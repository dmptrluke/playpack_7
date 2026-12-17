#!/usr/bin/env python3
"""Apply the pack's surface biome ranges to Terralith from a Pakku server ZIP."""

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
PACKS = RULES.resolve().parents[1] / "config/paxi/datapacks"
DATA = PACKS / "PlayPack 7 - Overworld Biomes/data"
DIMENSION = "minecraft/dimension/overworld.json"
# The climate boundaries in the CSV were drawn against Terralith 2.5.4.
TERRALITH_SHA256 = "fe3b1c69549857d2fb02f2c7fc722c620c0725340744d97fa9aae6b2bf707fb9"
AXES = ("temperature", "humidity", "continentalness", "erosion", "weirdness")
SLICES = re.compile(r"data/([a-z0-9_.-]+/blueprint/modded_biome_slices/[a-z0-9_./-]+\.json)")
ORIGINALS = "blueprint/blueprint/modded_biome_slices/originals.json"


def read_sources(pack):
    dimension = None
    slices = {}
    for name in pack.namelist():
        if not name.startswith("mods/") or not name.endswith(".jar"):
            continue
        with ZipFile(BytesIO(pack.read(name))) as mod:
            for path in mod.namelist():
                if path == "data/" + DIMENSION:
                    raw = mod.read(path)
                    if dimension is not None or hashlib.sha256(raw).hexdigest() != TERRALITH_SHA256:
                        raise SystemExit(f"Review the Overworld dimension in {name} before regenerating")
                    dimension = json.loads(raw)

                match = SLICES.fullmatch(path)
                if not match or match[1] == ORIGINALS:
                    continue
                key = match[1]
                entry = json.loads(mod.read(path))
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
    return dimension, slices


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
    return math.prod(row["parameters"][a][1] - row["parameters"][a][0] for a in AXES)


def apply_rules(rows, regional):
    original = {row["biome"] for row in rows}
    with RULES.open(encoding="utf-8", newline="") as stream:
        rules = csv.DictReader(stream)
        if rules.fieldnames != ["biome", "hosts", *AXES, "intent"]:
            raise SystemExit(f"Unexpected columns in {RULES.name}")
        for line, rule in enumerate(rules, 2):
            where = f"{RULES.name}:{line}"
            if None in rule or None in rule.values():
                raise SystemExit(f"{where} wrong number of columns")
            hosts = set(rule["hosts"].split())
            biome = rule["biome"]
            if not hosts or not hosts <= original or biome not in regional or biome in original:
                raise SystemExit(f"{where} invalid hosts or regional biome for {biome}")
            ranges = {}
            for axis in AXES:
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
                if row["biome"] not in hosts or row["parameters"]["depth"] != [-0.005, 0]:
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

    missing = (original | regional) - {row["biome"] for row in rows}
    if missing:
        raise SystemExit(f"Missing Overworld biomes: {sorted(missing)}")
    return rows


def generate(pack, output):
    dimension, slices = read_sources(pack)
    regional = set().union(*slices.values())
    source = dimension["generator"]["biome_source"]
    source["biomes"] = apply_rules(source["biomes"], regional)

    target = output / DIMENSION
    target.parent.mkdir(parents=True)
    target.write_text(json.dumps(dimension, separators=(",", ":")), encoding="utf-8")

    # Keep blueprint:originals from Wildlife and Resource Integration for Glimmering Weald.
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
