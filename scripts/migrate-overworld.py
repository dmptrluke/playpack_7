#!/usr/bin/env python3
"""Update a stopped PlayPack 7 v1.9.0-beta.2 world with nbtlib. Dry run unless --apply is given."""

import argparse
import hashlib
import json
import shutil
from ctypes import c_float
from pathlib import Path
from tempfile import TemporaryDirectory

import nbtlib as nbt


PRESET = (Path(__file__).resolve().parents[1] / "config/paxi/datapacks/PlayPack 7 - Overworld Biomes"
          / "data/minecraft/worldgen/world_preset/normal.json")
ORIGINAL = "89a3ac634ab03196fc5ab7f2b1486857f7dc2fdd1ca67468370f478277775773"
UPDATED = "b6001e9ae7ab38c6b3d57cb7d2de2b8940b8ca0b0216467100bc123b5ee2eda2"


def fingerprint(source):
    encoded = json.dumps(source.unpack(), sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(encoded).hexdigest()


def overworld(level):
    return level["Data"]["WorldGenSettings"]["dimensions"]["minecraft:overworld"]["generator"]["biome_source"]


def climate_value(value):
    # The preset and world codecs each truncate to ten-thousandths using Java floats.
    for _ in range(2):
        scaled = c_float(c_float(value).value * 10000).value
        value = c_float(int(scaled) / 10000).value
    return nbt.Float(value)


def parameter(bounds):
    if not isinstance(bounds, list):
        return climate_value(bounds)
    low, high = map(climate_value, bounds)
    return low if low == high else nbt.List[nbt.Float]([low, high])


def target():
    source = json.loads(PRESET.read_text())["dimensions"]["minecraft:overworld"]["generator"]["biome_source"]
    rows = nbt.List[nbt.Compound]()
    for row in source["biomes"]:
        parameters = nbt.Compound({
            key: parameter(value)
            for key, value in row["parameters"].items()
        })
        rows.append(nbt.Compound(biome=nbt.String(row["biome"]), parameters=parameters))
    return nbt.Compound(type=nbt.String(source["type"]), biomes=rows)


def migrate(world, apply):
    path = world / "level.dat"
    level = nbt.load(path)
    current = overworld(level)
    digest = fingerprint(current)
    if digest == UPDATED:
        print("World already updated")
        return
    if digest != ORIGINAL:
        raise SystemExit("Unrecognised Overworld biome distribution. No changes made.")
    new = target()
    if fingerprint(new) != UPDATED:
        raise SystemExit("Pack preset does not match the migration. No changes made.")
    if not apply:
        print("Matched PlayPack 7 v1.9.0-beta.2. Stop the server and use --apply to back up and update level.dat.")
        return

    current["biomes"] = new["biomes"]
    backup = world / "level.dat.before-vanilla-backport"
    with TemporaryDirectory(dir=world) as temp:
        updated = Path(temp) / "level.dat"
        level.save(updated)
        if fingerprint(overworld(nbt.load(updated))) != UPDATED:
            raise SystemExit("Failed to verify the new biome distribution.")
        with path.open("rb") as original, backup.open("xb") as copy:
            shutil.copyfileobj(original, copy)
        shutil.copymode(path, updated)
        updated.replace(path)
    print(f"Updated {path}. Original saved as {backup}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("world", type=Path)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    migrate(args.world, args.apply)
