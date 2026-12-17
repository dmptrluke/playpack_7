#!/usr/bin/env python3
"""Regenerate regional fish overrides from a Starcatcher JAR or Pakku server ZIP."""

import argparse
import json
import shutil
import subprocess
from collections import defaultdict
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile


DATA = (Path(__file__).resolve().parents[1] / "config/paxi/datapacks"
        / "PlayPack 7 - Fish Habitats/data")

# Extend each fish's biome whitelist. Keep the lake and cherry
# tags themselves narrow because other species use them as exclusions.
HABITATS = {
    "#playpack:fishing/deciduous": ["mistback_chub", "silverfin_pike"],
    "#playpack:fishing/autumn": ["pale_carp", "pinfish"],
    "#starcatcher:is_dark_forest": ["sludge_catfish"],
    "#playpack:fishing/grassland": ["mistback_chub", "drifting_bream", "sunflower_carp"],
    "minecraft:plains": ["mistback_chub", "drifting_bream", "silverfin_pike"],
    "#playpack:habitat/coniferous": ["crystalback_trout", "silverfin_pike"],
    "#playpack:habitat/rocky_highlands": ["crystalback_sturgeon", "frostjaw_trout", "frostgill_chub"],
    "#playpack:fishing/highlands": ["icetooth_sturgeon", "crystalback_trout", "frostjaw_trout"],
    "terralith:highlands": ["boreal"],
    "terralith:alpine_highlands": ["boreal"],
    "#playpack:fishing/cliffs": ["dripfin", "silverfin_pike"],

    "#playpack:habitat/snowy": ["frostjaw_trout"],
    "#playpack:habitat/snowy_open": ["frostgill_chub", "wintery_pike"],
    "#playpack:fishing/glacial": ["crystalback_trout", "blue_ice_pike"],
    "minecraft:river": ["minecraft:salmon"],
    "minecraft:frozen_river": [
        "minecraft:salmon", "frostjaw_trout", "crystalback_trout", "wintery_pike",
        "crystalback_sturgeon", "icetooth_sturgeon", "blue_ice_pike",
    ],
    "terralith:warm_river": ["minecraft:tropical_fish", "sludge_catfish"],

    "#playpack:fishing/blossom": ["petaldrift_carp"],
    "terralith:snowy_cherry_grove": ["blossomfish"],
    "#playpack:fishing/sakura": ["pink_koi", "rose_siamese_fish"],
    "#playpack:habitat/flowering": ["blossomfish", "petal_bass"],
    "#playpack:fishing/wildflowers": ["blossomfish", "petal_bass"],
    "minecraft:cherry_grove": ["pale_carp", "pinfish", "silverfin_pike", "mistback_chub"],
    "#playpack:fishing/fungal": [
        "vivid_moss", "sludge_catfish", "pale_carp", "pinfish", "silverfin_pike",
    ],

    "#playpack:habitat/tropical": ["bluegigi", "sludge_catfish"],
    "#playpack:fishing/rainforest_basins": ["lily_snapper", "downfall_bream"],
    "#playpack:habitat/savanna": ["sandtail", "mirage_carp"],
    "#playpack:habitat/badlands": ["scorchfish", "agave_bream"],
    "terralith:ancient_sands": ["agave_bream", "sandtail", "mirage_carp"],
    "terralith:red_oasis": ["agave_bream", "sandtail", "mirage_carp"],
    "#playpack:fishing/oases": ["sludge_catfish", "lily_snapper"],
    "atmospheric:snowy_scrubland": ["crystalback_trout"],

    "minecraft:cold_ocean": ["minecraft:salmon"],
    "minecraft:deep_cold_ocean": ["minecraft:salmon"],
    "#starcatcher:is_frozen_ocean": ["minecraft:salmon", "ironjaw_herring"],
    "minecraft:warm_ocean": [
        "dusktail_snapper", "ironjaw_herring", "blue_herring", "redscaled_tuna", "minecraft:pufferfish",
    ],
    "#playpack:fishing/geothermal": ["yellowstone_fish", "scorchfish"],
    "#playpack:fishing/mineral_caves": ["dripfin", "fossilized_angelfish"],
    "#playpack:fishing/lush_caves": ["vivid_moss", "mossfin", "shadowfin"],
    "terralith:cave/underground_jungle": ["lush_pike"],
    "terralith:cave/thermal_caves": ["yellowstone_fish"],
    "terralith:cave/frostfire_caves": ["yellowstone_fish"],
    "terralith:cave/ice_caves": ["dripfin"],
    "incendium:volcanic_deltas": ["willish"],
}


def open_starcatcher(path):
    if path.suffix.lower() != ".zip":
        return ZipFile(path)

    with ZipFile(path) as pack:
        jars = [name for name in pack.namelist() if Path(name).match("mods/starcatcher-*.jar")]
        if len(jars) != 1:
            raise SystemExit(f"Expected one Starcatcher JAR in {path}, found {len(jars)}")
        return ZipFile(BytesIO(pack.read(jars[0])))


def generate(source, output):
    additions = defaultdict(list)
    for habitat, species in HABITATS.items():
        for name in species:
            additions[name].append(habitat)

    for name, habitats in additions.items():
        namespace, _, path = name.rpartition(":")
        resource = f"{namespace or 'starcatcher'}/starcatcher/fish/{path}.json"
        fish = json.loads(source.read("data/" + resource))
        biome, = (r for r in fish["restrictions"] if r["type"] == "starcatcher:biome")
        if not biome["biomes"]:
            raise ValueError(f"{name} has no biome whitelist to extend")
        if name == "minecraft:salmon":
            # Starcatcher's river rule includes Warm River and excludes Frozen River.
            biome["biomes"].remove("#starcatcher:is_river")
            biome["blacklist"].remove("#starcatcher:is_cold_river")
        elif name in ("sandtail", "scorchfish", "mirage_carp"):
            # Snowy Scrubland inherits the warm lake tag through Forge's desert tag.
            biome["blacklist"].append("atmospheric:snowy_scrubland")
        biome["biomes"].extend(habitats)

        target = output / resource
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(fish, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Starcatcher JAR or Pakku server ZIP")
    parser.add_argument("--check", action="store_true", help="Report differences without writing files")
    args = parser.parse_args()

    with TemporaryDirectory(dir=DATA.parent, prefix="generated-") as tmp:
        output = Path(tmp) / "data"
        output.mkdir()
        with open_starcatcher(args.archive) as source:
            generate(source, output)

        if args.check:
            diff = subprocess.run([
                "git", "diff", "--no-index", "--no-renames", "--name-status",
                DATA.name, output.relative_to(DATA.parent),
            ], cwd=DATA.parent)
            if diff.returncode:
                raise SystemExit("Regenerate with python3 scripts/fish-habitats.py build/serverpack/*.zip")
        else:
            if DATA.exists():
                shutil.rmtree(DATA)
            output.rename(DATA)


if __name__ == "__main__":
    main()
