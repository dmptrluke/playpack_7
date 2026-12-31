# PlayPack 7 retrogen

Use Java 17 and a **stopped backup** of a normal PlayPack 7 v1.9.0-beta.2 or beta.3 world. Run the JAR from a terminal. No mod installation or client change is needed.

The default run previews new plants. Only `--out` writes a modified world, always to a new directory. Keep the original backup and allow enough space for a full copy. Work on trusted local files with their original `session.lock` and Open Parties and Claims data.

## Prepare matching terrain

If you already have a clean beta.3 world generated with the same seed, use it directly. Otherwise run the following with a trusted beta.3 **server pack ZIP** and the root of an installed Forge 1.20.1-47.4.28 server.

```sh
java -jar playpack-retrogen.jar prepare world beta3.zip forge-server fresh \
  --area 1024 3072 1535 3583
```

This executes the mods and scripts in the ZIP. It copies the Forge libraries and accepted EULA into a new folder, starts a loopback-only server with a 4 GiB heap, generates spawn and the selected areas with Chunky, then stops and checks coverage. The reference is `fresh/world`. The only setting taken from the input world is its seed. Progress is logged to `fresh/server.log`.

## Preview and copy

Use inclusive Overworld block coordinates in X1 Z1 X2 Z2 order. Every intersecting chunk is included. Repeat `--area` for disjoint patches, up to 65,536 chunks per pass. Use `--protect` for builds, roads or future projects. Repeat it as needed.

```sh
java -jar playpack-retrogen.jar world fresh/world \
  --area 1024 3072 1535 3583 --protect 1100 3200 1150 3240 --list
```

The preview lists chunk coordinates, skip reasons and totals. Without a reference, additions are limited to air above matching soil. This can still put plants on unclaimed landscaping. A zero inhabited time does not prove a chunk is untouched.

For stricter checks, supply a **clean beta.2 snapshot from before players arrived**. A snapshot of the builds you want to protect cannot identify those edits. If necessary, run `prepare` with a beta.2 ZIP and a different destination. Independent generation often differs, so fewer chunks will qualify.

```sh
java -jar playpack-retrogen.jar world fresh/world \
  --area 1024 3072 1535 3583 --protect 1100 3200 1150 3240 \
  --reference clean-beta2/world --biomes --list
```

Review the preview, then repeat your chosen command with `--out world-review`. Open the copy in beta.3 and inspect borders and builds before using it. Unchanged results create no copy.

## Scope

- The plant pass adds matching leaf litter, wildflowers, bushes, firefly bushes, cactus flowers and dry grass.
- `--reference` requires every block state and biome sample in the chunk to match. `--biomes` requires this check and uses only Dark Forest to Pale Garden, Forest to Dappled Forest and Terralith Deep Caves to Sulfur Caves. It converts selected natural materials while retaining the old terrain profile. Excluded chunks can leave straight edges.
- If any biome samples change, the copy also uses the beta.3 biome distribution for future chunks. For future generation alone, use [migrate-overworld.py](../migrate-overworld.py).
- The tool leaves structures, loot, entities, ores, fluids and other dimensions alone. It skips Creaking Hearts, springs and other features requiring block entities. Minecraft rebuilds lighting and heightmaps when it loads edited terrain.
- Spawn has an eight-chunk buffer. Claims, anchors, forced chunks, saved player positions, respawns and manual exclusions have a one-chunk buffer. The tool also skips unfinished or inhabited chunks and chunks with structures, block entities, entities or points of interest.
- Pregenerated chunks can still have work queued for their first tick. The tool reserves those positions and updates the block ID for queued leaves it converts. Unrecognised or delayed updates cause the chunk to be skipped.

## Build and test

From this directory, run `gradle jar` with Gradle 8.8 and JDK 17. The self-contained JAR is in `build/libs/`. Run `python3 test.py` on Linux with `nbtlib` and the `v1.9.0-beta.2` Git tag available.
