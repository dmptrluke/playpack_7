package playpack;

import java.io.IOException;
import java.nio.channels.OverlappingFileLockException;
import java.nio.file.*;
import java.util.*;

public final class Retrogen {
    private static final String USAGE = """
            java -jar playpack-retrogen.jar WORLD BETA3 --area X1 Z1 X2 Z2 [options]
            Use stopped world folders. The default previews additions to air above matching soil.
            --area X1 Z1 X2 Z2     Include intersecting Overworld chunks, in block coordinates. Repeatable.
            --protect X1 Z1 X2 Z2  Exclude these chunks and a one-chunk buffer. Repeatable.
            --reference BETA2      Require an exact terrain match to a clean pre-player world.
            --biomes               Convert terrain and update the copy's biome source. Requires --reference.
            --list                 Print the decision for every chunk.
            --out NEW_FOLDER       Write a separate world copy. Never overwrite an existing path.

            java -jar playpack-retrogen.jar prepare WORLD PACK.zip FORGE_DIR NEW_DIR --area X1 Z1 X2 Z2
            Run a trusted server pack and Chunky on loopback, using only the seed from WORLD.
            The generated world is NEW_DIR/world. The Forge installation must have an accepted eula.txt.
            """;

    private final Set<Chunk> area = new LinkedHashSet<>();
    private final List<Bounds> excluded = new ArrayList<>();
    private final Map<Chunk, byte[]> changes = new LinkedHashMap<>();
    private final Map<String, Integer> reasons = new TreeMap<>(), blocks = new TreeMap<>(), cells = new TreeMap<>();
    private Path referencePath;
    private Path output;
    private boolean biomes, list;

    public static void main(String[] args) {
        if (args.length == 0 || args[0].equals("--help")) {
            System.out.print(USAGE);
            return;
        }
        try {
            if (args[0].equals("prepare")) Prepare.run(args);
            else new Retrogen().run(args);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            System.err.println("Preparation interrupted.");
            System.exit(1);
        } catch (OverlappingFileLockException e) {
            System.err.println("Use separate world directories for the save and both references.");
            System.exit(1);
        } catch (IOException | RuntimeException e) {
            System.err.println("Retrogen stopped. " + e);
            System.exit(1);
        }
    }

    record Bounds(Chunk min, Chunk max) {
        static Bounds read(String[] args, int start) {
            if (start + 4 > args.length) throw new IllegalArgumentException("Expected X1 Z1 X2 Z2");
            int x1 = coordinate(args[start]), z1 = coordinate(args[start + 1]);
            int x2 = coordinate(args[start + 2]), z2 = coordinate(args[start + 3]);
            return new Bounds(Chunk.at(Math.min(x1, x2), Math.min(z1, z2)), Chunk.at(Math.max(x1, x2), Math.max(z1, z2)));
        }

        private static int coordinate(String value) {
            int n = Integer.parseInt(value);
            if (n < -30000000 || n > 30000000) throw new IllegalArgumentException("Outside world limits");
            return n;
        }

        boolean protects(Chunk pos) {
            return pos.x() >= min.x() - 1 && pos.x() <= max.x() + 1 && pos.z() >= min.z() - 1 && pos.z() <= max.z() + 1;
        }

        void include(Set<Chunk> chunks) {
            for (int z = min.z(); z <= max.z(); z++) {
                for (int x = min.x(); x <= max.x(); x++) {
                    chunks.add(new Chunk(x, z));
                    if (chunks.size() > 65536) throw new IllegalArgumentException("Use smaller areas, up to 65,536 chunks per pass");
                }
            }
        }
    }

    private void run(String[] args) throws IOException {
        if (args.length < 2) throw new IllegalArgumentException(USAGE);
        for (int i = 2; i < args.length; i++) {
            switch (args[i]) {
                case "--area", "--protect" -> {
                    Bounds bounds = Bounds.read(args, i + 1);
                    if (args[i].equals("--area")) bounds.include(area);
                    else excluded.add(bounds);
                    i += 4;
                }
                case "--biomes" -> biomes = true;
                case "--list" -> list = true;
                case "--reference", "--out" -> {
                    String flag = args[i];
                    if (++i >= args.length || args[i].startsWith("--")) throw new IllegalArgumentException("Missing path for " + flag);
                    if (flag.equals("--reference")) referencePath = Path.of(args[i]);
                    else output = Path.of(args[i]);
                }
                default -> throw new IllegalArgumentException("Unknown option " + args[i] + "\n" + USAGE);
            }
        }
        if (area.isEmpty()) throw new IllegalArgumentException("Specify --area X1 Z1 X2 Z2");
        if (biomes && referencePath == null) throw new IllegalArgumentException("--biomes requires --reference BETA2");

        try (World source = new World(Path.of(args[0]));
             World donor = new World(Path.of(args[1]));
             World reference = referencePath == null ? null : new World(referencePath)) {
            source.checkReference(donor, true);
            if (reference != null) source.checkReference(reference, false);
            if (output != null) validateOutput(source, donor, reference);
            if (reference == null) System.out.println("Plants only. Without a reference, player edits cannot be ruled out.");
            Protection protection = new Protection(source);
            for (Chunk pos : area) {
                String decision = plan(pos, protection, source, donor, reference);
                reasons.merge(decision, 1, Integer::sum);
                if (list) System.out.printf("%d,%d,%s%n", pos.x(), pos.z(), decision);
            }
            System.out.printf("%d of %d chunks selected. %s%n", changes.size(), area.size(), reasons);
            System.out.println("Blocks " + blocks);
            System.out.println("Biome cells " + cells);
            if (!source.updated && !cells.isEmpty()) System.out.println("The copy will also use beta.3 biomes in new chunks.");
            if (changes.isEmpty()) System.out.println("No changes. No copy created.");
            else if (output == null) System.out.println("Preview only. Use --out NEW_FOLDER to create a copy.");
            else writeCopy(source, donor);
        }
    }

    private String plan(Chunk pos, Protection protection, World source, World donor, World reference) throws IOException {
        if (protection.contains(pos) || excluded.stream().anyMatch(bounds -> bounds.protects(pos))) return "protected";
        var stored = pos.terrain(source.path);
        if (stored == null) return "absent or unfinished";
        String reason = Protection.skipReason(source.path, pos, stored);
        if (reason != null) return reason;

        var fresh = pos.terrain(donor.path);
        if (fresh == null) return "missing beta.3";
        if (fresh.getLong("InhabitedTime", -1) != 0) return "inhabited beta.3 reference";
        if (Protection.structured(fresh)) return "new structure";
        var land = new Terrain(stored);
        Terrain original;
        if (reference != null) {
            var clean = pos.terrain(reference.path);
            if (clean == null) return "missing beta.2";
            if (clean.getLong("InhabitedTime", -1) != 0) return "inhabited beta.2 reference";
            original = new Terrain(clean);
            if (!land.matches(original)) return "changed terrain";
        } else {
            original = new Terrain(stored);
        }
        var result = new Features(land, new Terrain(fresh), biomes, Protection.pending(stored, land));
        if (result.blocks.isEmpty() && result.cells.isEmpty()) return "no eligible features";

        changes.put(pos, Chunk.compress(land.save(stored, original)));
        result.blocks.forEach((id, count) -> blocks.merge(id, count, Integer::sum));
        result.cells.forEach((id, count) -> cells.merge(id, count, Integer::sum));
        return "selected";
    }

    private void validateOutput(World source, World donor, World reference) throws IOException {
        Path absolute = output.toAbsolutePath().normalize();
        if (Files.exists(absolute, LinkOption.NOFOLLOW_LINKS)) throw new IOException("Output already exists " + output);
        output = absolute.getParent().toRealPath().resolve(absolute.getFileName());
        if (output.startsWith(source.path) || output.startsWith(donor.path)
                || (reference != null && output.startsWith(reference.path))) {
            throw new IOException("Choose an output outside all input worlds");
        }
    }

    private void writeCopy(World source, World donor) throws IOException {
        Path staging = Files.createTempDirectory(output.getParent(), ".retrogen-");
        try {
            World.copyDirectory(source.path, staging);
            for (var change : changes.entrySet()) change.getKey().append(staging, change.getValue());
            if (!source.updated && !cells.isEmpty()) source.migrateCopy(staging, donor);
            Files.move(staging, output);
            System.out.println("Wrote " + output);
        } catch (IOException | RuntimeException e) {
            System.err.println("Incomplete copy left at " + staging + ". Do not load it.");
            throw e;
        }
    }
}
