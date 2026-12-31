#!/usr/bin/env python3
"""Apply the pack's Overworld biome ranges to Terralith from a Pakku server ZIP."""

import argparse
import csv
import hashlib
import json
import math
import re
import shutil
import subprocess
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile


RULES = Path(__file__).with_suffix(".csv")
CAVE_RULES = RULES.with_name("cave-biomes.csv")
CAVE_SHA256 = "b799668cbbc0903e885f5b638119d0221186e5dbfe812eaf391f86ab8a97bd42"
CAVE_CREEPERS = {
    "yungscavebiomes:lost_caves": "creeperoverhaul:desert_creeper",
    "yungscavebiomes:frosted_caves": "creeperoverhaul:snowy_creeper",
}
PACKS = RULES.resolve().parents[1] / "config/paxi/datapacks"
DATA = PACKS / "PlayPack 7 - Overworld Biomes/data"
DIMENSION = "minecraft/dimension/overworld.json"
# The climate boundaries in the CSV were drawn against Terralith 2.5.4.
TERRALITH_SHA256 = "fe3b1c69549857d2fb02f2c7fc722c620c0725340744d97fa9aae6b2bf707fb9"
MOONLIGHT_VALLEY = "terralith:moonlight_valley"
VALLEY_REPLACEMENTS = {
    "minecraft:plains", "terralith:steppe", "terralith:cold_shrubland",
    "terralith:blooming_valley", "terralith:blooming_plateau",
}
AXES = ("temperature", "humidity", "continentalness", "erosion", "weirdness")
CAVE_AXES = ("depth", "temperature", "humidity", "erosion", "continentalness", "weirdness")
SLICES = re.compile(r"data/([a-z0-9_.-]+/blueprint/modded_biome_slices/[a-z0-9_./-]+\.json)")
ORIGINALS = "blueprint/blueprint/modded_biome_slices/originals.json"


def cave_definitions(mod):
    for biome, creeper in CAVE_CREEPERS.items():
        namespace, name = biome.split(":")
        path = f"{namespace}/worldgen/biome/{name}.json"
        text = mod.read("data/" + path).decode("utf-8")
        definition = json.loads(re.sub(r"(?m)^ *//.*$", "", text))
        # Match Terralith's feature order. Appending this ore at the end can create a cycle.
        ores = definition["features"][6]
        ores.insert(ores.index("minecraft:ore_diamond") + 1, "minecraft:ore_diamond_medium")
        monsters = definition["spawners"]["monster"]
        vanilla, = (spawn for spawn in monsters if spawn["type"] == "minecraft:creeper")
        vanilla["type"] = creeper
        yield path, definition


def read_sources(pack):
    dimension = None
    slices = {}
    caves = {}
    required = {
        "com/dmptr/earlyloader/CaveDependencyLocator.class",
        "com/dmptr/playpatches/mixin/CaveModulesMixin.class",
        "com/dmptr/playpatches/mixin/CaveCreeperSpawnsMixin.class",
    }
    for name in pack.namelist():
        if not name.startswith("mods/") or not name.endswith(".jar"):
            continue
        data = pack.read(name)
        with ZipFile(BytesIO(data)) as mod:
            names = mod.namelist()
            if "terrablender/api/Regions.class" in names:
                raise SystemExit(f"TerraBlender conflicts with direct Overworld placement in {name}")
            required.difference_update(names)
            if "data/yungscavebiomes/worldgen/biome/lost_caves.json" in names:
                if caves or hashlib.sha256(data).hexdigest() != CAVE_SHA256:
                    raise SystemExit(f"Review the early loader and biome definitions in {name}")
                caves.update(cave_definitions(mod))
            for path in names:
                if path == "data/" + DIMENSION:
                    raw = mod.read(path)
                    if dimension is not None or hashlib.sha256(raw).hexdigest() != TERRALITH_SHA256:
                        raise SystemExit(f"Review the Overworld dimension in {name} before regenerating")
                    dimension = json.loads(raw)

                match = SLICES.fullmatch(path)
                if not match:
                    continue
                key = match[1]
                entry = json.loads(mod.read(path))
                if key == ORIGINALS:
                    if entry["provider"]["type"] != "blueprint:original":
                        raise SystemExit(f"Review the Blueprint slice {path} in {name}")
                    slices[key] = set()
                    continue
                if "minecraft:overworld" not in entry["levels"]:
                    continue
                provider = entry["provider"]
                if (
                    key in slices
                    or ".." in Path(key).parts
                    or entry["levels"] != ["minecraft:overworld"]
                    or provider["type"] != "blueprint:multi_noise"
                    or not provider.get("only_map_from_areas")
                ):
                    raise SystemExit(f"Review the Blueprint slice {path} in {name}")
                slices[key] = set(provider["areas"].values())

    if dimension is None:
        raise SystemExit("Missing Terralith Overworld dimension in the server ZIP")
    if not caves:
        raise SystemExit("Missing YUNG's Cave Biomes in the server ZIP")
    if required:
        raise SystemExit(f"Missing PlayPatches cave support in the server ZIP: {sorted(required)}")
    return dimension, slices, caves


def split(row, biome, ranges):
    """Peel off the parts outside the edit, narrowing one axis at a time."""
    params = row["parameters"].copy()
    pieces = []
    for axis, (left, right) in ranges.items():
        low, high = params[axis]
        if low >= right or high <= left:
            return None
        # Adjacent intervals share endpoints in Terralith's multi-noise table.
        if low < left:
            pieces.append({**row, "parameters": {**params, axis: [low, left]}})
        if high > right:
            pieces.append({**row, "parameters": {**params, axis: [right, high]}})
        params[axis] = [max(low, left), min(high, right)]

    pieces.append({"biome": biome, "parameters": params})
    return pieces


def volume(row):
    return math.prod(row["parameters"][a][1] - row["parameters"][a][0] for a in CAVE_AXES)


def apply_rules(rows, targets, rules_file):
    surface = rules_file == RULES
    axes = AXES if surface else CAVE_AXES
    original = {row["biome"] for row in rows}
    with rules_file.open(encoding="utf-8", newline="") as stream:
        rules = csv.DictReader(stream)
        if rules.fieldnames != ["biome", "hosts", *axes, "intent"]:
            raise SystemExit(f"Unexpected columns in {rules_file.name}")
        for line, rule in enumerate(rules, 2):
            where = f"{rules_file.name}:{line}"
            if None in rule or None in rule.values():
                raise SystemExit(f"{where} wrong number of columns")
            hosts = set(rule["hosts"].split())
            biome = rule["biome"]
            # Redistribute Moonlight Valley last so earlier rules cannot claim its replacements.
            if surface and biome in VALLEY_REPLACEMENTS:
                if hosts != {MOONLIGHT_VALLEY} or biome not in original:
                    raise SystemExit(f"{where} invalid Moonlight Valley replacement")
            elif not hosts or not hosts <= original or biome not in targets or biome in original:
                raise SystemExit(f"{where} invalid hosts or biome for {biome}")
            if not surface and hosts != {"terralith:cave/deep_caves"}:
                raise SystemExit(f"{where} expected Deep Caves as the only host")
            ranges = {}
            for axis in axes:
                if rule[axis]:
                    try:
                        lo, hi = map(float, rule[axis].split(".."))
                    except ValueError:
                        raise SystemExit(f"{where} invalid {axis} range") from None
                    if not -2 <= lo < hi <= 2:
                        raise SystemExit(f"{where} invalid {axis} range")
                    ranges[axis] = (lo, hi)

            # Only original hosts remain eligible, so earlier rows win overlaps.
            unused = hosts.copy()
            updated = []
            for row in rows:
                if row["biome"] not in hosts or (surface and row["parameters"]["depth"] != [-0.005, 0]):
                    updated.append(row)
                    continue
                pieces = split(row, biome, ranges)
                if pieces is None:
                    updated.append(row)
                    continue
                if not math.isclose(sum(map(volume, pieces)), volume(row), rel_tol=1e-12):
                    raise SystemExit(f"{where} split changed climate volume for {row['biome']}")
                unused.discard(row["biome"])
                updated.extend(pieces)
            if unused:
                raise SystemExit(f"{where} no matching range for {sorted(unused)}")
            rows = updated

    present = {row["biome"] for row in rows}
    if surface:
        if MOONLIGHT_VALLEY in present:
            raise SystemExit("Unassigned Moonlight Valley ranges")
        original.remove(MOONLIGHT_VALLEY)
    missing = (original | targets) - present
    if missing:
        raise SystemExit(f"Missing Overworld biomes: {sorted(missing)}")
    return rows


def generate(pack, output):
    dimension, slices, caves = read_sources(pack)
    regional = set().union(*slices.values(), {"minecraft:pale_garden", "minecraft:dappled_forest"})
    source = dimension["generator"]["biome_source"]
    surface = apply_rules(source["biomes"], regional, RULES)
    source["biomes"] = apply_rules(surface, {"quark:glimmering_weald", "minecraft:sulfur_caves", *CAVE_CREEPERS}, CAVE_RULES)

    tags = {
        "terralith/tags/worldgen/biome/has_structure/mining_outpost.json": {
            "replace": False, "values": list(CAVE_CREEPERS),
        },
        "terralith/tags/worldgen/biome/has_structure/mage_tower.json": {
            "replace": False, "values": ["terralith:moonlight_grove"],
        },
    }
    for path, definition in (caves | tags).items():
        target = output / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(definition, indent=2) + "\n", encoding="utf-8")

    # A dimension override wins over the player's world type, including Superflat.
    # Use Terralith only in Normal and keep vanilla fallbacks for the other dimensions.
    preset = {"dimensions": {
        "minecraft:overworld": dimension,
        "minecraft:the_end": {
            "type": "minecraft:the_end",
            "generator": {
                "type": "minecraft:noise",
                "biome_source": {"type": "minecraft:the_end"},
                "settings": "minecraft:end",
            },
        },
        "minecraft:the_nether": {
            "type": "minecraft:the_nether",
            "generator": {
                "type": "minecraft:noise",
                "biome_source": {"type": "minecraft:multi_noise", "preset": "minecraft:nether"},
                "settings": "minecraft:nether",
            },
        },
    }}
    target = output / "minecraft/worldgen/world_preset/normal.json"
    target.parent.mkdir(parents=True)
    target.write_text(json.dumps(preset, separators=(",", ":")), encoding="utf-8")

    disabled = {"levels": [], "weight": 1, "provider": {"type": "blueprint:original"}}
    for key in sorted(slices):
        target = output / key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(disabled, indent=2) + "\n", encoding="utf-8")
    print(f"{len(source['biomes'])} climate entries, {len(regional)} regional biomes, {len(slices)} slices disabled")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Pakku server ZIP")
    parser.add_argument("--check", action="store_true", help="Report differences without writing files")
    args = parser.parse_args()

    with TemporaryDirectory(dir=DATA.parent, prefix="generated-") as tmp:
        output = Path(tmp) / "data"
        with ZipFile(args.archive) as pack:
            generate(pack, output)

        if args.check:
            diff = subprocess.run([
                "git", "diff", "--no-index", "--no-renames", "--name-status",
                DATA.name, output.relative_to(DATA.parent),
            ], cwd=DATA.parent)
            if diff.returncode:
                raise SystemExit("Regenerate with python3 scripts/overworld-biomes.py build/serverpack/*.zip")
        else:
            if DATA.exists():
                shutil.rmtree(DATA)
            output.rename(DATA)


if __name__ == "__main__":
    main()
