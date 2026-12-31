package playpack;

import java.io.IOException;
import java.util.*;
import net.kyori.adventure.nbt.*;

// Minecraft 1.20.1 Overworld sections, ordered by Y, then Z, then X.
final class Terrain {
    static final int SECTIONS = 24;
    static final int BLOCKS = 4096;
    static final int CELLS = 64;

    final CompoundBinaryTag[] blocks = new CompoundBinaryTag[SECTIONS * BLOCKS];
    final StringBinaryTag[] biomes = new StringBinaryTag[SECTIONS * CELLS];

    Terrain(CompoundBinaryTag chunk) throws IOException {
        boolean[] seen = new boolean[SECTIONS];
        for (BinaryTag value : chunk.getList("sections")) {
            var section = (CompoundBinaryTag) value;
            int index = section.getInt("Y", -100) + 4;
            if (index < 0 || index >= SECTIONS || seen[index]) throw new IOException("Unexpected section height");
            seen[index] = true;
            unpack(section.getCompound("block_states"), blocks, index, BLOCKS, 4);
            unpack(section.getCompound("biomes"), biomes, index, CELLS, 1);
        }
        for (boolean present : seen) if (!present) throw new IOException("Incomplete section data");
    }

    boolean matches(Terrain other) {
        return Arrays.equals(blocks, other.blocks) && Arrays.equals(biomes, other.biomes);
    }

    static int cell(int block) {
        // One biome sample covers 4 x 4 x 4 blocks.
        return (block >> 10) * 16 + ((block >> 6) & 3) * 4 + ((block >> 2) & 3);
    }

    private static int bits(int minBits, int count) {
        return Math.max(minBits, Integer.SIZE - Integer.numberOfLeadingZeros(count - 1));
    }

    private static void unpack(CompoundBinaryTag container, BinaryTag[] output, int section, int count, int minBits)
            throws IOException {
        var palette = container.getList("palette");
        int start = section * count;
        if (palette.size() < 1 || palette.size() > count) throw new IOException("Invalid palette size");
        if (palette.size() == 1) {
            if (container.get("data") != null) throw new IOException("Unexpected data for uniform palette");
            Arrays.fill(output, start, start + count, palette.get(0));
            return;
        }

        int bits = bits(minBits, palette.size());
        int perLong = 64 / bits;
        long[] words = container.getLongArray("data");
        if (words.length != (count + perLong - 1) / perLong) throw new IOException("Invalid packed data length");
        for (int i = 0; i < count; i++) {
            int entry = (int) (words[i / perLong] >>> ((i % perLong) * bits)) & ((1 << bits) - 1);
            if (entry >= palette.size()) throw new IOException("Invalid palette index");
            output[start + i] = palette.get(entry);
        }
    }

    private static CompoundBinaryTag pack(BinaryTag[] values, int start, int count, int minBits) {
        var indices = new LinkedHashMap<BinaryTag, Integer>();
        for (int i = start; i < start + count; i++) indices.putIfAbsent(values[i], indices.size());
        var container = CompoundBinaryTag.empty().put("palette", ListBinaryTag.from(indices.keySet()));
        if (indices.size() == 1) return container;

        int bits = bits(minBits, indices.size());
        int perLong = 64 / bits;
        long[] words = new long[(count + perLong - 1) / perLong];
        for (int i = 0; i < count; i++) {
            long value = indices.get(values[start + i]);
            words[i / perLong] |= value << ((i % perLong) * bits);
        }
        return container.putLongArray("data", words);
    }

    CompoundBinaryTag save(CompoundBinaryTag source, Terrain original) throws IOException {
        var sections = ListBinaryTag.builder();
        for (BinaryTag tag : source.getList("sections")) {
            var section = (CompoundBinaryTag) tag;
            int index = section.getInt("Y") + 4;
            int b = index * BLOCKS, c = index * CELLS;
            if (!Arrays.equals(blocks, b, b + BLOCKS, original.blocks, b, b + BLOCKS)) {
                section = section.put("block_states", pack(blocks, b, BLOCKS, 4));
            }
            if (!Arrays.equals(biomes, c, c + CELLS, original.biomes, c, c + CELLS)) {
                section = section.put("biomes", pack(biomes, c, CELLS, 1));
            }
            sections.add(section.remove("BlockLight").remove("SkyLight"));
        }
        // Let the server calculate height and lighting from the edited blocks.
        var updated = source.put("sections", sections.build()).remove("isLightOn").remove("Heightmaps");
        if (source.getList("block_ticks").size() > 0) {
            var ticks = ListBinaryTag.builder();
            for (var entry : source.getList("block_ticks")) {
                var tick = (CompoundBinaryTag) entry;
                int index = Protection.tickIndex(source, tick);
                if (!blocks[index].equals(original.blocks[index])) {
                    // Minecraft ignores a scheduled tick if the stored leaf ID no longer matches.
                    String replacement = blocks[index].getString("Name");
                    if (!replacement.endsWith("_leaves") || !tick.getString("i").equals(original.blocks[index].getString("Name"))) {
                        throw new IOException("Unexpected change at a scheduled block");
                    }
                    tick = tick.putString("i", replacement);
                }
                ticks.add(tick);
            }
            updated = updated.put("block_ticks", ticks.build());
        }
        if (!matches(new Terrain(updated))) throw new IOException("Failed palette round-trip");
        return updated;
    }
}
