package playpack;

import java.io.IOException;
import java.nio.file.*;
import java.util.*;
import net.kyori.adventure.nbt.*;

import static java.nio.file.LinkOption.NOFOLLOW_LINKS;
import static playpack.World.OVERWORLD;

final class Protection {
    private final Set<Chunk> protectedChunks = new HashSet<>();

    Protection(World world) throws IOException {
        protect(Chunk.at(integer(world.data, "SpawnX"), integer(world.data, "SpawnZ")), 8);
        if (world.data.get("Player") != null) player(compound(world.data, "Player"));

        Path players = world.path.resolve("playerdata");
        if (Files.exists(players, NOFOLLOW_LINKS)) {
            try (var files = Files.newDirectoryStream(players, "*.dat")) {
                for (Path file : files) player(World.read(file));
            }
        }

        Path data = world.path.resolve("data");
        Path claims = data.resolve("openpartiesandclaims/player-claims");
        if (!Files.isDirectory(claims, NOFOLLOW_LINKS)) throw new IOException("Missing claims folder " + claims);
        try (var files = Files.newDirectoryStream(claims, "*.nbt")) {
            for (Path file : files) {
                var dimensions = compound(World.read(file), "dimensions");
                if (dimensions.get(OVERWORLD) == null) continue;
                var overworld = compound(dimensions, OVERWORLD);
                for (BinaryTag entry : list(overworld, "claims")) {
                    claimPositions(list((CompoundBinaryTag) entry, "positions"));
                }
                if (overworld.get("anchors") != null) claimPositions(list(overworld, "anchors"));
            }
        }

        Path chunks = data.resolve("chunks.dat");
        if (Files.exists(chunks, NOFOLLOW_LINKS)) {
            var tickets = compound(World.read(chunks), "data");
            if (!(tickets.get("Forced") instanceof LongArrayBinaryTag forced)) throw malformed("Forced");
            for (long pos : forced.value()) forced(pos);
            if (tickets.get("ForgeForced") != null) {
                for (BinaryTag mod : list(tickets, "ForgeForced")) {
                    for (BinaryTag entry : list((CompoundBinaryTag) mod, "ModForced")) {
                        if (!(((CompoundBinaryTag) entry).get("Chunk") instanceof LongBinaryTag pos)) throw malformed("Chunk");
                        forced(pos.value());
                    }
                }
            }
        }
    }

    private static IOException malformed(String key) {
        return new IOException("Invalid or missing saved protection data for " + key);
    }

    private static int integer(CompoundBinaryTag tag, String key) throws IOException {
        if (tag.get(key) instanceof IntBinaryTag number) return number.value();
        throw malformed(key);
    }

    private static CompoundBinaryTag compound(CompoundBinaryTag tag, String key) throws IOException {
        if (tag.get(key) instanceof CompoundBinaryTag data) return data;
        throw malformed(key);
    }

    private static ListBinaryTag list(CompoundBinaryTag tag, String key) throws IOException {
        if (tag.get(key) instanceof ListBinaryTag data) return data;
        throw malformed(key);
    }

    private void claimPositions(ListBinaryTag positions) throws IOException {
        for (BinaryTag entry : positions) {
            var tag = (CompoundBinaryTag) entry;
            protect(new Chunk(integer(tag, "x"), integer(tag, "z")), 1);
        }
    }

    private void player(CompoundBinaryTag player) throws IOException {
        if (OVERWORLD.equals(player.getString("SpawnDimension", OVERWORLD)) && player.get("SpawnX") != null) {
            protect(Chunk.at(integer(player, "SpawnX"), integer(player, "SpawnZ")), 1);
        }
        if (OVERWORLD.equals(player.getString("Dimension", OVERWORLD))) {
            var pos = list(player, "Pos");
            if (pos.size() != 3 || pos.elementType() != BinaryTagTypes.DOUBLE) throw malformed("Pos");
            protect(Chunk.at((int) Math.floor(pos.getDouble(0)), (int) Math.floor(pos.getDouble(2))), 1);
        }
    }

    private void forced(long packed) {
        protect(new Chunk((int) packed, (int) (packed >>> 32)), 1);
    }

    void protect(Chunk centre, int radius) {
        for (int dz = -radius; dz <= radius; dz++) {
            for (int dx = -radius; dx <= radius; dx++) {
                protectedChunks.add(new Chunk(centre.x() + dx, centre.z() + dz));
            }
        }
    }

    boolean contains(Chunk chunk) {
        return protectedChunks.contains(chunk);
    }

    static boolean structured(CompoundBinaryTag terrain) throws IOException {
        var structures = compound(terrain, "structures");
        return !compound(structures, "starts").keySet().isEmpty() || !compound(structures, "References").keySet().isEmpty();
    }

    // Chunky saves the generator's pending leaf, falling-block and fluid updates before the first tick.
    private static boolean naturalTicks(ListBinaryTag ticks, boolean fluids) {
        for (var entry : ticks) {
            var tick = (CompoundBinaryTag) entry;
            if (tick.getInt("p", -1) != 0 || tick.getInt("t", 1) > 0) return false;
            String id = tick.getString("i");
            boolean natural = switch (id) {
                case "minecraft:water", "minecraft:flowing_water", "minecraft:lava", "minecraft:flowing_lava" -> fluids;
                case "minecraft:gravel", "minecraft:sand", "minecraft:magma_block", "minecraft:cave_air" -> !fluids;
                default -> !fluids && id.endsWith("_leaves");
            };
            if (!natural) return false;
        }
        return true;
    }

    static int tickIndex(CompoundBinaryTag data, CompoundBinaryTag tick) throws IOException {
        int x = integer(tick, "x"), y = integer(tick, "y"), z = integer(tick, "z");
        if ((x >> 4) != data.getInt("xPos") || (z >> 4) != data.getInt("zPos") || y < -64 || y > 319) {
            throw malformed("scheduled tick position");
        }
        return (y + 64) * 256 + (z & 15) * 16 + (x & 15);
    }

    static BitSet pending(CompoundBinaryTag data, Terrain land) throws IOException {
        var reserved = new BitSet();
        var sections = list(data, "PostProcessing");
        if (sections.size() > Terrain.SECTIONS) throw malformed("PostProcessing");
        for (int section = 0; section < sections.size(); section++) {
            for (var value : (ListBinaryTag) sections.get(section)) {
                if (!(value instanceof ShortBinaryTag offset)) throw malformed("PostProcessing");
                int packed = offset.value();
                if (packed < 0 || packed >= 4096) throw malformed("PostProcessing");
                // The post-processing list packs Z, Y, X. Section palettes use Y, Z, X.
                int index = ((packed & 0xf0) << 4) | ((packed & 0xf00) >> 4) | (packed & 15);
                reserved.set(section * Terrain.BLOCKS + index);
            }
        }
        for (var tick : data.getList("fluid_ticks")) reserved.set(tickIndex(data, (CompoundBinaryTag) tick));
        for (var entry : data.getList("block_ticks")) {
            var tick = (CompoundBinaryTag) entry;
            int index = tickIndex(data, tick);
            String id = tick.getString("i");
            if (!id.endsWith("_leaves") || !id.equals(land.blocks[index].getString("Name"))) reserved.set(index);
        }
        return reserved;
    }

    static String skipReason(Path world, Chunk pos, CompoundBinaryTag data) throws IOException {
        if (data.getLong("InhabitedTime", -1) != 0) return "inhabited";
        if (list(data, "block_entities").size() != 0) return "block entities";
        if (structured(data)) return "structures";
        if (!naturalTicks(list(data, "block_ticks"), false) || !naturalTicks(list(data, "fluid_ticks"), true)
                || data.getList("leavesbegone:random_block_ticks").size() != 0) return "scheduled updates";
        for (var entry : compound(data, "ForgeCaps")) {
            if (!entry.getKey().equals("starcatcher:fishing_bob")
                    || !entry.getValue().equals(CompoundBinaryTag.empty())) return "mod data";
        }
        var entities = pos.read(world, "entities");
        if (entities != null && list(entities, "Entities").size() != 0) return "entities";
        var poi = pos.read(world, "poi");
        if (poi != null && !compound(poi, "Sections").keySet().isEmpty()) return "points of interest";
        return null;
    }
}
