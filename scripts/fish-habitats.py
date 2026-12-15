#!/usr/bin/env python3
"""Regenerate regional fish overrides with python3 scripts/fish-habitats.py mods/starcatcher-*.jar."""

import json
import sys
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile


DATA = (Path(__file__).resolve().parents[1] / "config/paxi/datapacks"
        / "PlayPack 7 - Fishing Integration/data")

# Each row extends the fish's existing biome whitelist. Keep the lake and cherry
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
    "#playpack:fishing/cliffs": ["dripfin", "silverfin_pike"],

    "#playpack:habitat/snowy": ["frostjaw_trout"],
    "#playpack:habitat/snowy_open": ["frostgill_chub", "wintery_pike"],
    "#playpack:fishing/glacial": ["crystalback_trout", "blue_ice_pike"],
    "minecraft:frozen_river": [
        "frostjaw_trout", "crystalback_trout", "wintery_pike",
        "crystalback_sturgeon", "icetooth_sturgeon", "blue_ice_pike",
    ],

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

    "#starcatcher:is_frozen_ocean": ["ironjaw_herring"],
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


def main(jar):
    additions = defaultdict(list)
    for habitat, species in HABITATS.items():
        for name in species:
            additions[name].append(habitat)

    with ZipFile(jar) as source:
        for name, habitats in additions.items():
            namespace, _, path = name.rpartition(":")
            resource = f"{namespace or 'starcatcher'}/starcatcher/fish/{path}.json"
            fish = json.loads(source.read("data/" + resource))
            biome, = (r for r in fish["restrictions"] if r["type"] == "starcatcher:biome")
            if not biome["biomes"]:
                raise ValueError(f"{name} has no biome whitelist to extend")
            biome["biomes"].extend(habitats)

            target = DATA / resource
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(json.dumps(fish, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
