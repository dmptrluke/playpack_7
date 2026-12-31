package playpack;

import java.io.*;
import java.nio.channels.FileChannel;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.util.*;
import net.kyori.adventure.nbt.*;

import static java.nio.file.LinkOption.NOFOLLOW_LINKS;
import static net.kyori.adventure.nbt.BinaryTagIO.Compression.GZIP;

final class World implements Closeable {
    static final String OVERWORLD = "minecraft:overworld";
    static final int VERSION = 3465;
    private static final BinaryTagIO.Reader READER = BinaryTagIO.reader(128L << 20);

    final Path path;
    final CompoundBinaryTag level;
    final CompoundBinaryTag data;
    final CompoundBinaryTag settings;
    final CompoundBinaryTag generator;
    final CompoundBinaryTag climate;
    final boolean updated;
    private final FileChannel lock;

    World(Path world) throws IOException {
        path = world.toRealPath();
        lock = FileChannel.open(path.resolve("session.lock"), StandardOpenOption.READ, NOFOLLOW_LINKS);
        try {
            if (lock.tryLock(0, Long.MAX_VALUE, true) == null) {
                throw new IOException("Stop the game or server first. World is locked at " + path);
            }
            level = read(path.resolve("level.dat"));
            data = level.getCompound("Data");
            settings = data.getCompound("WorldGenSettings");
            generator = settings.getCompound("dimensions").getCompound(OVERWORLD).getCompound("generator");
            climate = generator.getCompound("biome_source");
            if (data.getInt("DataVersion") != VERSION || !(settings.get("seed") instanceof LongBinaryTag)
                    || !"minecraft:noise".equals(generator.getString("type"))
                    || !OVERWORLD.equals(generator.getString("settings"))
                    || !settings.getBoolean("generate_features")) {
                throw new IOException("Expected a normal PlayPack 7 1.20.1 world at " + path);
            }
            updated = switch (fingerprint(climate)) {
                case "56c661e1a287d9c1d14485c758489c9510921d3bb8cb0ec8ea63c1014255e9b6" -> false;
                case "d351e9d243645ccdb8454e9187610e29f755676dd4f73cf5ace5c824855fc2f8" -> true;
                default -> throw new IOException("Unknown Overworld biome settings at " + path);
            };
        } catch (IOException | RuntimeException e) {
            lock.close();
            throw e;
        }
    }

    @Override public void close() throws IOException {
        lock.close();
    }

    static CompoundBinaryTag read(Path file) throws IOException {
        if (!Files.isRegularFile(file, NOFOLLOW_LINKS)) throw new IOException("Missing or unsafe file " + file);
        try (var stream = new BufferedInputStream(Files.newInputStream(file))) {
            stream.mark(2);
            boolean compressed = stream.read() == 0x1f && stream.read() == 0x8b;
            stream.reset();
            return READER.read(stream, compressed ? GZIP : BinaryTagIO.Compression.NONE);
        }
    }

    // Compare the exact saved climate rows. Compound order can vary between saves.
    private static String fingerprint(BinaryTag tag) throws IOException {
        try {
            var hash = MessageDigest.getInstance("SHA-256");
            var stream = new DigestOutputStream(OutputStream.nullOutputStream(), hash);
            encode(tag, new DataOutputStream(stream));
            return HexFormat.of().formatHex(hash.digest());
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new AssertionError(e);
        }
    }

    private static void encode(BinaryTag tag, DataOutputStream out) throws IOException {
        out.writeByte(tag.type().id());
        if (tag instanceof CompoundBinaryTag compound) {
            for (String key : new TreeSet<>(compound.keySet())) {
                encode(StringBinaryTag.stringBinaryTag(key), out);
                encode(compound.get(key), out);
            }
            out.writeByte(0);
        } else if (tag instanceof ListBinaryTag list) {
            for (BinaryTag value : list) encode(value, out);
            out.writeByte(0);
        } else if (tag instanceof StringBinaryTag text) {
            out.writeUTF(text.value());
        } else if (tag instanceof FloatBinaryTag number) {
            out.writeFloat(number.value());
        } else throw new IOException("Unexpected tag in biome source");
    }

    void checkReference(World reference, boolean expectUpdated) throws IOException {
        if (path.equals(reference.path)) throw new IOException("Use distinct worlds for the save and references");
        if (settings.getLong("seed") != reference.settings.getLong("seed")) {
            throw new IOException("Different world seed at " + reference.path);
        }
        if (reference.updated != expectUpdated || !generator.put("biome_source", reference.climate).equals(reference.generator)) {
            throw new IOException("Expected a clean beta." + (expectUpdated ? 3 : 2) + " reference at " + reference.path);
        }
    }

    static void copyDirectory(Path path, Path target) throws IOException {
        Files.walkFileTree(path, new SimpleFileVisitor<>() {
            @Override public FileVisitResult preVisitDirectory(Path dir, BasicFileAttributes attributes) throws IOException {
                if (!dir.equals(path)) Files.createDirectory(target.resolve(path.relativize(dir)));
                return FileVisitResult.CONTINUE;
            }

            @Override public FileVisitResult visitFile(Path file, BasicFileAttributes attributes) throws IOException {
                if (!attributes.isRegularFile()) throw new IOException("Unsafe file " + file);
                Path destination = target.resolve(path.relativize(file));
                // Opening a second descriptor for the source lock can release the process's lock on Unix.
                if (file.equals(path.resolve("session.lock"))) {
                    Files.writeString(destination, "\u2603", StandardOpenOption.CREATE_NEW);
                } else {
                    Files.copy(file, destination, StandardCopyOption.COPY_ATTRIBUTES);
                }
                return FileVisitResult.CONTINUE;
            }
        });
    }

    void migrateCopy(Path target, World donor) throws IOException {
        var dimensions = settings.getCompound("dimensions");
        var overworld = dimensions.getCompound(OVERWORLD).put("generator", generator.put("biome_source", donor.climate));
        var newSettings = settings.put("dimensions", dimensions.put(OVERWORLD, overworld));
        var migrated = level.put("Data", data.put("WorldGenSettings", newSettings));
        Path file = target.resolve("level.dat");
        BinaryTagIO.writer().write(migrated, file, GZIP);
        if (!read(file).equals(migrated)) throw new IOException("Failed to verify " + file);
    }
}
