package playpack;

import java.io.*;
import java.nio.file.*;
import java.time.Instant;
import net.kyori.adventure.nbt.*;

import static java.nio.file.LinkOption.NOFOLLOW_LINKS;
import static net.kyori.adventure.nbt.BinaryTagIO.Compression.*;

record Chunk(int x, int z) {
    private static final int SECTOR = 4096;
    private static final BinaryTagIO.Reader READER = BinaryTagIO.reader(16L << 20);

    static Chunk at(int blockX, int blockZ) {
        return new Chunk(blockX >> 4, blockZ >> 4);
    }

    private Path region(Path world, String folder) throws IOException {
        Path directory = world.resolve(folder);
        if (Files.isSymbolicLink(directory)) throw new IOException("Symbolic link " + directory);
        return directory.resolve("r." + (x >> 5) + "." + (z >> 5) + ".mca");
    }

    private int index() {
        return 4 * ((x & 31) + (z & 31) * 32);
    }

    CompoundBinaryTag read(Path world, String folder) throws IOException {
        Path path = region(world, folder);
        if (Files.notExists(path, NOFOLLOW_LINKS)) return null;
        if (!Files.isRegularFile(path, NOFOLLOW_LINKS)) throw new IOException("Unsafe region " + path);
        try (var file = new RandomAccessFile(path.toFile(), "r")) {
            if (file.length() == 0) return null; // Forge creates empty region files on lookup.
            if (file.length() < 2 * SECTOR) throw new IOException("Truncated region header " + path);
            file.seek(index());
            int location = file.readInt();
            if (location == 0) return null;
            long offset = (long) (location >>> 8) * SECTOR;
            int sectors = location & 255;
            if (offset < 2 * SECTOR || sectors == 0 || offset + 5 > file.length()) {
                throw new IOException("Invalid sector in " + path + " at " + this);
            }

            file.seek(offset);
            int length = file.readInt();
            if (length <= 1 || length > sectors * SECTOR - 4 || offset + length + 4 > file.length()) {
                throw new IOException("Unsupported or truncated record in " + path + " at " + this);
            }
            var codec = switch (file.readUnsignedByte()) {
                case 1 -> GZIP;
                case 2 -> ZLIB;
                case 3 -> NONE;
                default -> throw new IOException("Unsupported or external chunk in " + path + " at " + this);
            };
            byte[] bytes = new byte[length - 1];
            file.readFully(bytes);
            return READER.read(new ByteArrayInputStream(bytes), codec);
        }
    }

    CompoundBinaryTag terrain(Path world) throws IOException {
        var chunk = read(world, "region");
        if (chunk == null || !"minecraft:full".equals(chunk.getString("Status"))) return null;
        if (chunk.getInt("DataVersion") != World.VERSION || chunk.getInt("yPos") != -4
                || chunk.getInt("xPos", Integer.MIN_VALUE) != x || chunk.getInt("zPos", Integer.MIN_VALUE) != z) {
            throw new IOException("Unexpected chunk version or coordinates at " + this + " in " + world);
        }
        return chunk;
    }

    static byte[] compress(CompoundBinaryTag tag) throws IOException {
        var stream = new ByteArrayOutputStream();
        BinaryTagIO.writer().write(tag, stream, ZLIB);
        if (stream.size() + 5 > 255 * SECTOR) throw new IOException("Modified chunk would require external storage");
        return stream.toByteArray();
    }

    // Only on a private copy. Appending keeps all unrelated records at their exact original offsets.
    void append(Path target, byte[] data) throws IOException {
        int sectors = (data.length + 5 + SECTOR - 1) / SECTOR;
        try (var file = new RandomAccessFile(region(target, "region").toFile(), "rw")) {
            long first = (file.length() + SECTOR - 1) / SECTOR;
            if (first < 2 || first > 0xffffff) throw new IOException("Invalid region length at " + this);
            file.seek(first * SECTOR);
            file.writeInt(data.length + 1);
            file.writeByte(2);
            file.write(data);
            file.setLength((first + sectors) * SECTOR);
            file.seek(index());
            file.writeInt(((int) first << 8) | sectors);
            file.seek(SECTOR + index());
            file.writeInt((int) Instant.now().getEpochSecond());
        }
        var expected = READER.read(new ByteArrayInputStream(data), ZLIB);
        if (!expected.equals(terrain(target))) throw new IOException("Failed to verify " + this);
    }
}
