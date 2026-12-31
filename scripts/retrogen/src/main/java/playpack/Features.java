package playpack;

import java.util.*;
import net.kyori.adventure.nbt.*;

final class Features {
    private static final String PALE = "minecraft:pale_garden";
    private static final String DAPPLED = "minecraft:dappled_forest";
    private static final String SULFUR = "minecraft:sulfur_caves";
    private static final Map<String, String> HOSTS = Map.of(
            PALE, "minecraft:dark_forest", DAPPLED, "minecraft:forest", SULFUR, "terralith:cave/deep_caves");

    private static final Set<String> PLANTS = Set.of("minecraft:leaf_litter", "minecraft:wildflowers",
            "minecraft:bush", "minecraft:firefly_bush", "minecraft:cactus_flower",
            "minecraft:short_dry_grass", "minecraft:tall_dry_grass");
    private static final Set<String> SOIL = Set.of("minecraft:dirt", "minecraft:grass_block",
            "minecraft:coarse_dirt", "minecraft:podzol", "minecraft:rooted_dirt", "minecraft:moss_block",
            "minecraft:pale_moss_block", "minecraft:mud", "minecraft:sand", "minecraft:red_sand",
            "minecraft:terracotta", "minecraft:cactus");
    private static final Set<String> ROCK = Set.of("minecraft:stone", "minecraft:deepslate",
            "minecraft:granite", "minecraft:diorite", "minecraft:andesite", "minecraft:tuff");
    private static final int UP = 256;
    final Map<String, Integer> blocks = new TreeMap<>();
    final Map<String, Integer> cells = new TreeMap<>();
    private final Terrain land;
    private final Terrain donor;
    private final BitSet reserved;

    Features(Terrain land, Terrain donor, boolean biomes, BitSet reserved) {
        this.land = land;
        this.donor = donor;
        this.reserved = reserved;
        if (biomes) {
            for (int i = 0; i < land.biomes.length; i++) {
                String target = donor.biomes[i].value();
                if (land.biomes[i].value().equals(HOSTS.get(target))) {
                    land.biomes[i] = donor.biomes[i];
                    cells.merge(target, 1, Integer::sum);
                }
            }
            if (!cells.isEmpty()) convert();
        }
        decorate();
    }

    private static String name(CompoundBinaryTag block) {
        return block.getString("Name");
    }

    private static String property(CompoundBinaryTag block, String key) {
        return block.getCompound("Properties").getString(key);
    }

    private void place(int i, CompoundBinaryTag state) {
        land.blocks[i] = state;
        blocks.merge(name(state), 1, Integer::sum);
    }

    // Keep tree shapes, leaf distances, ground height and cave openings from the original save.
    private void convert() {
        for (int i = 0; i < land.blocks.length; i++) {
            if (reserved.get(i)) continue;
            String biome = land.biomes[Terrain.cell(i)].value();
            var existing = land.blocks[i];
            var generated = donor.blocks[i];
            String old = name(existing), next = name(generated);
            if (SULFUR.equals(biome)) {
                if (ROCK.contains(old) && (next.equals("minecraft:sulfur") || next.equals("minecraft:cinnabar"))) {
                    place(i, generated);
                }
                continue;
            }
            boolean pale = PALE.equals(biome);
            if (!pale && !DAPPLED.equals(biome)) continue;
            switch (old) {
                case "minecraft:oak_log", "minecraft:birch_log", "minecraft:dark_oak_log" ->
                    place(i, existing.putString("Name", pale ? "minecraft:pale_oak_log" : "minecraft:poplar_log"));
                case "minecraft:oak_leaves", "minecraft:birch_leaves", "minecraft:dark_oak_leaves" -> {
                    if (!"false".equals(property(existing, "persistent"))) continue;
                    String leaves = pale ? "minecraft:pale_oak_leaves" : poplarLeaves(i);
                    place(i, existing.putString("Name", leaves));
                }
                case "minecraft:grass_block", "minecraft:dirt" -> {
                    if (next.equals(pale ? "minecraft:pale_moss_block" : "minecraft:coarse_dirt")) place(i, generated);
                }
            }
        }
    }

    private String poplarLeaves(int i) {
        // Sample the donor canopy in this column, even when the original tree is a different height.
        for (int dy = 0; dy <= 8; dy++) {
            for (int j : new int[]{i + dy * UP, i - dy * UP}) {
                if (j < 0 || j >= donor.blocks.length) continue;
                String leaf = name(donor.blocks[j]);
                if (leaf.equals("minecraft:red_poplar_leaves") || leaf.equals("minecraft:yellow_poplar_leaves")
                        || leaf.equals("minecraft:orange_poplar_leaves")) return leaf;
            }
        }
        return "minecraft:orange_poplar_leaves";
    }

    private void decorate() {
        for (int i = UP; i < land.blocks.length - UP; i++) {
            if (reserved.get(i) || reserved.get(i - UP)) continue;
            var state = donor.blocks[i];
            String next = name(state);
            if (next.equals("minecraft:air") || next.equals("minecraft:cave_air")) continue;
            String biome = land.biomes[Terrain.cell(i)].value();
            if (SULFUR.equals(biome) && next.equals("minecraft:sulfur_spike")) {
                spike(i);
                continue;
            }
            if (!name(land.blocks[i]).equals("minecraft:air")) continue;
            if (!PLANTS.contains(next) && !forestPlant(biome, state)) continue;
            var ground = land.blocks[i - UP];
            if (!SOIL.contains(name(ground)) || !ground.equals(donor.blocks[i - UP])) continue;
            place(i, state);
        }
    }

    private static boolean forestPlant(String biome, CompoundBinaryTag state) {
        String next = name(state);
        if (DAPPLED.equals(biome)) return next.equals("minecraft:red_shrub");
        if (!PALE.equals(biome)) return false;
        return next.equals("minecraft:closed_eyeblossom") || next.equals("minecraft:open_eyeblossom")
                || (next.equals("minecraft:pale_moss_carpet") && "true".equals(property(state, "bottom")));
    }

    // Only transplant a complete, dry spike with an intact base and a free tip.
    private void spike(int start) {
        String direction = property(donor.blocks[start], "vertical_direction");
        int step = direction.equals("up") ? UP : -UP;
        String base = name(land.blocks[start - step]);
        if (!base.equals("minecraft:sulfur") && !base.equals("minecraft:cinnabar")) return;
        for (int i = start; i >= UP && i < land.blocks.length - UP; i += step) {
            var spike = donor.blocks[i];
            if (!name(spike).equals("minecraft:sulfur_spike") || !direction.equals(property(spike, "vertical_direction"))
                    || !"false".equals(property(spike, "waterlogged")) || !air(i)
                    || !SULFUR.equals(land.biomes[Terrain.cell(i)].value())) return;
            if ("tip".equals(property(spike, "thickness"))) {
                if (!air(i + step)) return;
                for (int j = start; j != i + step; j += step) place(j, donor.blocks[j]);
                return;
            }
        }
    }

    private boolean air(int i) {
        String id = name(land.blocks[i]);
        return !reserved.get(i) && (id.equals("minecraft:air") || id.equals("minecraft:cave_air"));
    }
}
