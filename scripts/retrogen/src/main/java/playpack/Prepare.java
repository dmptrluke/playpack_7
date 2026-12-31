package playpack;

import java.io.*;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.zip.ZipFile;

import static playpack.Retrogen.Bounds;

final class Prepare {
    private static final boolean WINDOWS = File.separatorChar == '\\';
    private static final String FORGE = "libraries/net/minecraftforge/forge/1.20.1-47.4.28/"
            + (WINDOWS ? "win_args.txt" : "unix_args.txt");
    private static final Set<String> PACK_FOLDERS = Set.of("mods", "config", "defaultconfigs", "kubejs");

    static void run(String[] args) throws IOException, InterruptedException {
        if (args.length < 10) throw new IllegalArgumentException("Expected prepare WORLD PACK.zip FORGE_DIR NEW_DIR --area X1 Z1 X2 Z2");
        var areas = new LinkedHashSet<Bounds>();
        var chunks = new HashSet<Chunk>();
        for (int i = 5; i < args.length; i += 5) {
            if (!args[i].equals("--area")) throw new IllegalArgumentException("Expected --area X1 Z1 X2 Z2");
            var area = Bounds.read(args, i + 1);
            area.include(chunks);
            areas.add(area);
        }
        Path archive = Path.of(args[2]).toRealPath();
        Path forge = Path.of(args[3]).toRealPath();
        Path work = Path.of(args[4]).toAbsolutePath().normalize();
        if (Files.exists(work, LinkOption.NOFOLLOW_LINKS)) throw new IOException("Output already exists " + work);
        work = work.getParent().toRealPath().resolve(work.getFileName());
        long seed;
        try (var source = new World(Path.of(args[1]))) {
            if (work.startsWith(source.path) || work.startsWith(forge)) {
                throw new IOException("Choose a new folder outside the save and the Forge installation");
            }
            seed = source.settings.getLong("seed");
        }

        stage(archive, forge, work, seed);
        System.out.println("Starting isolated Forge. See " + work.resolve("server.log"));
        generate(work, areas);
        try (var generated = new World(work.resolve("world"))) {
            if (generated.settings.getLong("seed") != seed) throw new IOException("Generated seed mismatch");
            for (Chunk chunk : chunks) {
                if (chunk.terrain(generated.path) == null) throw new IOException("Missing full chunk " + chunk);
            }
            System.out.printf("Verified %d beta.%d chunks in %s%n", chunks.size(), generated.updated ? 3 : 2, generated.path);
        }
    }

    private static void stage(Path archive, Path forge, Path work, long seed) throws IOException {
        if (!Files.isRegularFile(forge.resolve(FORGE))) throw new IOException("Missing Forge runtime " + FORGE);
        var eula = new Properties();
        try (var in = Files.newInputStream(forge.resolve("eula.txt"))) {
            eula.load(in);
        }
        if (!Boolean.parseBoolean(eula.getProperty("eula"))) throw new IOException("Forge installation has no accepted EULA");

        try (var zip = new ZipFile(archive.toFile())) {
            if (zip.getEntry("mods/Chunky-1.3.146.jar") == null || zip.getEntry(
                    "config/paxi/datapacks/PlayPack 7 - Overworld Biomes/data/minecraft/worldgen/world_preset/normal.json") == null) {
                throw new IOException("Expected the PlayPack 7 beta.2 or beta.3 server pack ZIP");
            }
            Files.createDirectory(work);
            for (var entries = zip.entries(); entries.hasMoreElements();) {
                var entry = entries.nextElement();
                Path relative = Path.of(entry.getName()).normalize();
                if (!PACK_FOLDERS.contains(relative.getName(0).toString()) || entry.isDirectory()) continue;
                Path file = work.resolve(relative);
                if (relative.getRoot() != null || !file.startsWith(work)) throw new IOException("Unsafe ZIP entry " + entry.getName());
                Files.createDirectories(file.getParent());
                try (var data = zip.getInputStream(entry)) {
                    Files.copy(data, file);
                }
            }
        }
        World.copyDirectory(forge.resolve("libraries"), Files.createDirectory(work.resolve("libraries")));
        Files.copy(forge.resolve("eula.txt"), work.resolve("eula.txt"));
        Files.writeString(work.resolve("server.properties"), """
                server-ip=127.0.0.1
                server-port=0
                white-list=true
                enforce-whitelist=true
                enable-rcon=false
                view-distance=3
                simulation-distance=3
                max-tick-time=180000
                level-seed=%d
                """.formatted(seed), StandardOpenOption.CREATE_NEW);
    }

    private static void generate(Path work, Set<Bounds> areas) throws IOException, InterruptedException {
        String java = Path.of(System.getProperty("java.home"), "bin", WINDOWS ? "java.exe" : "java").toString();
        Path log = work.resolve("server.log");
        var server = new ProcessBuilder(java, "-Xms512m", "-Xmx4G", "-XX:ActiveProcessorCount=4", "@" + FORGE, "nogui")
                .directory(work.toFile()).redirectErrorStream(true).redirectOutput(log.toFile()).start();
        var shutdown = new Thread(server::destroy);
        Runtime.getRuntime().addShutdownHook(shutdown);
        try (var console = new PrintWriter(server.getOutputStream(), true);
             var output = new RandomAccessFile(log.toFile(), "r")) {
            await(server, output, "DedicatedServer]: Done (", Duration.ofMinutes(10));
            console.println("gamerule doMobSpawning false");
            console.println("gamerule randomTickSpeed 0");
            console.println("gamerule doWeatherCycle false");
            console.println("chunky world minecraft:overworld");
            await(server, output, "World changed to minecraft:overworld", Duration.ofSeconds(60));
            for (var area : areas) {
                String corners = "%d %d %d %d".formatted(area.min().x() * 16, area.min().z() * 16,
                        area.max().x() * 16 + 15, area.max().z() * 16 + 15);
                System.out.println("Generating " + corners);
                console.println("chunky corners " + corners);
                await(server, output, "Shape changed to ", Duration.ofSeconds(60));
                console.println("chunky start");
                await(server, output, "Task finished for minecraft:overworld", Duration.ofHours(12));
            }
            console.println("save-all flush");
            await(server, output, "Saved the game", Duration.ofMinutes(10));
            console.println("stop");
            if (!server.waitFor(180, TimeUnit.SECONDS) || server.exitValue() != 0) {
                throw new IOException("Forge did not exit cleanly. See " + log);
            }
        } finally {
            if (server.isAlive()) {
                server.destroy();
                if (!server.waitFor(30, TimeUnit.SECONDS)) server.destroyForcibly().waitFor();
            }
            Runtime.getRuntime().removeShutdownHook(shutdown);
        }
    }

    private static void await(Process server, RandomAccessFile log, String marker, Duration timeout)
            throws IOException, InterruptedException {
        long end = System.nanoTime() + timeout.toNanos();
        while (System.nanoTime() < end) {
            String line;
            while ((line = log.readLine()) != null) {
                if (line.contains(marker)) return;
                if (line.contains("Task stopped for ") || line.contains("Failed to start the minecraft server")) {
                    throw new IOException(line);
                }
            }
            if (!server.isAlive()) throw new IOException("Forge exited before " + marker);
            Thread.sleep(250);
        }
        throw new IOException("Timeout waiting for " + marker);
    }
}
