"""Offline CLI regression tests. Requires nbtlib, Java 17 and the beta.2 Git tag."""

import hashlib
import io
import runpy
import shutil
import struct
import subprocess
import tempfile
import unittest
import zlib
from pathlib import Path

import nbtlib as n

HERE = Path(__file__).resolve().parent
PACK = HERE.parents[1]
JAR = HERE / "build/libs/playpack-retrogen.jar"
MIGRATION = runpy.run_path(str(HERE.parent / "migrate-overworld.py"))
OVERWORLD = "minecraft:overworld"
CLAIMS = "data/openpartiesandclaims/player-claims"
Z = -65


def run(*args, fail=False):
    result = subprocess.run(["java", "-Xmx512m", "-jar", JAR, *map(str, args)], text=True, capture_output=True)
    if bool(result.returncode) != fail:
        raise AssertionError(result.stdout + result.stderr)
    return result.stderr if fail else result.stdout


def save(tag, path, compressed=True):
    path.parent.mkdir(parents=True, exist_ok=True)
    n.File(tag, gzipped=compressed).save(path)


def level(path, climate, seed=7007):
    gen = n.Compound(type=n.String("minecraft:noise"), settings=n.String(OVERWORLD), biome_source=climate)
    settings = n.Compound(seed=n.Long(seed), generate_features=n.Byte(1),
                          dimensions=n.Compound({OVERWORLD: n.Compound(generator=gen)}))
    data = n.Compound(DataVersion=n.Int(3465), SpawnX=n.Int(0), SpawnZ=n.Int(0), WorldGenSettings=settings)
    save({"Data": data, "other": n.String("preserve me")}, path / "level.dat")
    (path / "session.lock").write_text("☃")


def state(name):
    return n.Compound(Name=n.String("minecraft:" + name))


def terrain(x, new=False):
    sections = n.List[n.Compound]()
    for y in range(-4, 20):
        block = {3: "grass_block", 6: "dark_oak_log"}.get(y, "air")
        container = n.Compound(palette=n.List([state(block)]))
        if y == 4 and new:
            # A single leaf litter block at local 0,0 above identical ground.
            container = n.Compound(palette=n.List([state("air"), state("leaf_litter")]),
                                   data=n.LongArray([1] + [0] * 255))
        biome = "pale_garden" if new and y == 6 else "dark_forest"
        zones = n.Compound(palette=n.List([n.String("minecraft:" + biome)]))
        sections.append(n.Compound(Y=n.Byte(y), block_states=container, biomes=zones))
    return n.Compound(
        xPos=n.Int(x), zPos=n.Int(Z), yPos=n.Int(-4), Status=n.String("minecraft:full"), DataVersion=n.Int(3465),
        sections=sections, structures=n.Compound(starts=n.Compound(), References=n.Compound()),
        block_entities=n.List(), block_ticks=n.List(), fluid_ticks=n.List(), PostProcessing=n.List(),
        InhabitedTime=n.Long(0), ForgeCaps=n.Compound(), LastUpdate=n.Long(91))


def region(path, folder, x):
    return path / folder / f"r.{x // 32}.{Z // 32}.mca"


def record(path, x, folder="region", tag=None):
    file = region(path, folder, x)
    offset = (x % 32 + (Z % 32) * 32) * 4
    if tag is None:
        with file.open("rb") as stream:
            stream.seek(offset)
            stream.seek(int.from_bytes(stream.read(3), "big") * 4096)
            size = int.from_bytes(stream.read(4), "big")
            return stream.read(size)
    buf = io.BytesIO()
    n.File(tag).write(buf)
    payload = b"\x02" + zlib.compress(buf.getvalue())
    assert len(payload) + 4 <= 4096
    if not file.exists():
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(bytes(8192))
    with file.open("r+b") as stream:
        end = stream.seek(0, 2)
        stream.seek(offset)
        stream.write(struct.pack(">I", (end // 4096 << 8) + 1))
        stream.seek(end)
        stream.write((struct.pack(">I", len(payload)) + payload).ljust(4096, b"\0"))


def hashes(path):
    return {p.relative_to(path): hashlib.sha256(p.read_bytes()).digest() for p in path.rglob("*") if p.is_file()}


def pos(x):
    return n.Compound(x=n.Int(x), z=n.Int(Z))


def packed(x):
    return n.Long((Z << 32) | (x & 0xffffffff))


class Retrogen(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.root = root = Path(cls.tmp.name)
        cls.old, cls.new = root / "old", root / "new"
        cls.area = ["--area", -36 * 16, Z * 16, 8 * 16, Z * 16]
        target = MIGRATION["target"]
        preset = MIGRATION["PRESET"].relative_to(PACK)
        level(cls.new, target())
        original = root / "original.json"
        original.write_bytes(subprocess.check_output(["git", "-C", PACK, "show", f"v1.9.0-beta.2:{preset}"]))
        target.__globals__["PRESET"] = original
        level(cls.old, target())
        for x in range(-36, 9):
            record(cls.old, x, tag=terrain(x))
            record(cls.new, x, tag=terrain(x, new=True))

    def setUp(self):
        self.source = self.root / self._testMethodName
        shutil.copytree(self.old, self.source)
        (self.source / CLAIMS).mkdir(parents=True)
        self.copy = self.source.with_suffix(".copy")
        self.strict = ["--reference", self.old, "--biomes"]

    def test_protection_and_copy(self):
        world = self.source
        edits = {
            -35: {"InhabitedTime": n.Long(1)},
            -34: {"block_entities": n.List([n.Compound(id=n.String("minecraft:chest"))])},
            -33: {"structures": n.Compound(starts=n.Compound(village=n.Compound()), References=n.Compound())},
            -32: {"block_ticks": n.List([pos(-32)])},
            -31: {"ForgeCaps": n.Compound(custom=n.Compound())},
        }
        for x, values in edits.items():
            data = terrain(x)
            data.update(values)
            record(world, x, tag=data)
        marker = terrain(-30)
        marker["sections"][17]["block_states"] = n.Compound(
            palette=n.List([state("air"), state("diamond_block")]), data=n.LongArray([1] + [0] * 255))
        record(world, -30, tag=marker)
        record(world, -29, "entities", n.Compound(Entities=n.List([pos(-29)])))
        record(world, -28, "poi", n.Compound(Sections=n.Compound(occupied=n.Compound())))
        claims = n.Compound(claims=n.List([n.Compound(positions=n.List([pos(-26)]))]), anchors=n.List([pos(-23)]))
        save({"dimensions": n.Compound({OVERWORLD: claims})}, world / CLAIMS / "test.nbt", compressed=False)
        tickets = n.Compound(Forced=n.LongArray([packed(-20)]),
                             ForgeForced=n.List([n.Compound(ModForced=n.List([n.Compound(Chunk=packed(-17))]))]))
        save({"data": tickets}, world / "data/chunks.dat")
        save({"Dimension": n.String(OVERWORLD), "Pos": n.List[n.Double]([-222., 68., Z * 16.]),
              "SpawnX": n.Int(-11 * 16), "SpawnZ": n.Int(Z * 16)}, world / "playerdata/user.dat")
        (world / "other-dimension").write_bytes(b"test")
        exclude = ["--protect", -8 * 16, Z * 16, -8 * 16, Z * 16]
        inputs = [world, self.new, *self.area, *self.strict, *exclude, "--list"]
        before = {p: hashes(p) for p in (world, self.old, self.new)}
        report = run(*inputs)
        self.assertIn(f"-30,{Z},changed terrain", report)
        self.assertIn(f"-36,{Z},selected", report)
        self.assertIn("Preview only", report)
        run(*inputs, "--out", self.copy)
        self.assertEqual(before, {p: hashes(p) for p in before})
        self.assertEqual((self.copy / "other-dimension").read_bytes(), b"test")
        for x in range(-36, 9):
            self.assertEqual(record(world, x) == record(self.copy, x), -35 <= x <= -7, x)
        for folder, x in [("entities", -29), ("poi", -28)]:
            self.assertEqual(record(world, x, folder), record(self.copy, x, folder))
        migrated = n.load(self.copy / "level.dat")
        self.assertEqual(MIGRATION["fingerprint"](MIGRATION["overworld"](migrated)), MIGRATION["UPDATED"])
        self.assertEqual(migrated["other"], "preserve me")
        self.assertIn("0 of 45 chunks selected", run(self.copy, *inputs[1:]))

    def test_plants_only(self):
        run(self.source, self.new, *self.area, "--out", self.copy)
        self.assertEqual((self.source / "level.dat").read_bytes(), (self.copy / "level.dat").read_bytes())
        tag = n.File.parse(io.BytesIO(zlib.decompress(record(self.copy, -36)[1:])))
        self.assertEqual(tag["LastUpdate"], 91)
        self.assertEqual(tag["sections"][10], terrain(-36)["sections"][10])
        self.assertIn(state("leaf_litter"), tag["sections"][8]["block_states"]["palette"])
        self.assertIn("0 of 45 chunks selected", run(self.copy, self.new, *self.area))

    def test_dry_grass_and_untouched_ores(self):
        donor = self.source.with_suffix(".donor")
        reference = self.source.with_suffix(".before")
        shutil.copytree(self.new, donor)
        shutil.copytree(self.old, reference)
        old, fresh = terrain(-36), terrain(-36, new=True)
        for tag in (old, fresh):
            tag["sections"][7]["block_states"]["palette"][0] = state("sand")
        fresh["sections"][8]["block_states"]["palette"][1] = state("tall_dry_grass")
        for tag, biome, rock in [(old, "terralith:cave/deep_caves", "diamond_ore"),
                                 (fresh, "minecraft:sulfur_caves", "sulfur")]:
            tag["sections"][1]["biomes"]["palette"][0] = n.String(biome)
            tag["sections"][1]["block_states"]["palette"][0] = state(rock)
        record(self.source, -36, tag=old)
        record(reference, -36, tag=old)
        record(donor, -36, tag=fresh)
        args = [self.source, donor, "--area", -576, Z * 16, -576, Z * 16, "--reference", reference, "--biomes"]
        run(*args, "--out", self.copy)
        tag = n.File.parse(io.BytesIO(zlib.decompress(record(self.copy, -36)[1:])))
        self.assertIn(state("tall_dry_grass"), tag["sections"][8]["block_states"]["palette"])
        self.assertEqual(tag["sections"][1]["block_states"], old["sections"][1]["block_states"])
        self.assertEqual(tag["sections"][1]["biomes"], fresh["sections"][1]["biomes"])
        fresh["InhabitedTime"] = n.Long(1)
        record(donor, -36, tag=fresh)
        self.assertIn("inhabited beta.3 reference", run(*args))

    def test_pregeneration_queues(self):
        reference = self.source.with_suffix(".before")
        shutil.copytree(self.old, reference)
        source = terrain(-36)
        leaf = state("dark_oak_leaves")
        leaf["Properties"] = n.Compound(persistent=n.String("false"), distance=n.String("3"))
        source["sections"][10]["block_states"]["palette"][0] = leaf
        tick = n.Compound(x=n.Int(-576), y=n.Int(96), z=n.Int(Z * 16),
                          i=n.String("minecraft:dark_oak_leaves"), t=n.Int(-5), p=n.Int(0))
        source["block_ticks"] = n.List([tick])
        source["fluid_ticks"] = n.List([n.Compound(dict(tick, i=n.String("minecraft:water"), y=n.Int(30)))])
        source["PostProcessing"] = n.List([n.List[n.Short]() for _ in range(24)])
        source["PostProcessing"][8].append(n.Short(0))
        for folder in [reference, self.source]:
            record(folder, -36, tag=source)
        args = [self.source, self.new, "--area", -576, Z * 16, -576, Z * 16, "--reference", reference]
        self.assertIn("0 of 1 chunks selected", run(*args))
        run(*args, "--biomes", "--out", self.copy)
        result = n.File.parse(io.BytesIO(zlib.decompress(record(self.copy, -36)[1:])))
        for key in ["fluid_ticks", "PostProcessing"]:
            self.assertEqual(source[key], result[key])
        self.assertEqual(result["sections"][8], source["sections"][8])
        self.assertEqual(result["block_ticks"][0], dict(tick, i=n.String("minecraft:pale_oak_leaves")))
        tick["i"] = n.String("minecraft:repeater")
        record(self.source, -36, tag=source)
        self.assertIn("scheduled updates", run(*args, "--biomes"))

    def test_reject_unsafe_inputs(self):
        args = [self.source, self.new, *self.area]
        self.assertIn("requires --reference", run(*args, "--biomes", fail=True))
        self.assertIn("Missing path", run(*args, "--out", fail=True))
        self.assertIn("already exists", run(*args, "--out", self.old, fail=True))
        self.assertIn("outside", run(*args, "--out", self.source / "nested", fail=True))
        save({}, self.source / CLAIMS / "unknown.nbt")
        self.assertIn("dimensions", run(*args, "--out", self.copy, fail=True))
        level(self.source, MIGRATION["target"](), seed=999)
        self.assertIn("seed", run(*args, "--out", self.copy, fail=True))
        self.assertFalse(self.copy.exists())

    def test_truncated_and_unrecognised_data(self):
        args = [self.source, self.new, *self.area, "--out", self.copy]
        region(self.source, "region", -36).write_bytes(bytes(4096))
        self.assertIn("Truncated region", run(*args, fail=True))
        level(self.source, n.Compound(type=n.String("minecraft:fixed")))
        self.assertIn("Unknown Overworld biome", run(*args, fail=True))
        self.assertFalse(self.copy.exists())

    def test_preparation_paths(self):
        args = ["prepare", self.source, JAR, self.old]
        self.assertIn("already exists", run(*args, self.new, *self.area, fail=True))
        self.assertIn("outside", run(*args, self.source / "server", *self.area, fail=True))
        self.assertIn("Missing Forge runtime", run(*args, self.copy, *self.area, fail=True))
        self.assertFalse(self.copy.exists())

    def test_locked_world(self):
        import fcntl
        with (self.source / "session.lock").open("r+b") as lock:
            fcntl.lockf(lock, fcntl.LOCK_EX)
            self.assertIn("locked", run(self.source, self.new, *self.area, fail=True))


if __name__ == "__main__":
    unittest.main()
