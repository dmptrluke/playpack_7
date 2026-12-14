#!/usr/bin/env python3
"""Check the effective client and server contents of the Pakku Modrinth export."""

import hashlib
import json
import sys
from graphlib import CycleError, TopologicalSorter
from pathlib import Path, PurePosixPath
from zipfile import ZipFile


LAYERS = {
    "overrides": ("client", "server"),
    "client-overrides": ("client",),
    "server-overrides": ("server",),
}
DIRECTORIES = {"MOD": "mods", "SHADER": "shaderpacks",
               "RESOURCE_PACK": "resourcepacks", "DATAPACK": "datapacks"}


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def hashes(data):
    return {algorithm: hashlib.new(algorithm, data).hexdigest()
            for algorithm in ("sha1", "sha512", "md5")}


def add(files, sides, path, digests):
    require(path and not path.startswith("/") and "\\" not in path
            and ".." not in PurePosixPath(path).parts, f"Unsafe path: {path}")
    for side in sides:
        require(path not in files[side], f"Duplicate {side} file: {path}")
        files[side][path] = digests


def expected_contents(config, lock):
    files = {"client": {}, "server": {}}
    for project in lock["projects"]:
        require(len(project["files"]) == 1, "Expected one locked file per project")
        file = project["files"][0]
        identifiers = [*project.get("slug", {}).values(),
                       *project.get("name", {}).values(),
                       *project.get("id", {}).values(), file["file_name"]]
        properties = {}
        for identifier in identifiers:
            properties.update(config.get("projects", {}).get(identifier, {}))
        side = properties.get("side", project.get("side")) or "BOTH"
        require(side in {"CLIENT", "SERVER", "BOTH"}, f"Unknown side: {side}")
        sides = {
            "CLIENT": ("client",),
            "SERVER": ("client", "server")
            if config.get("export_server_side_projects_to_client") else ("server",),
            "BOTH": ("client", "server"),
        }[side]
        directory = DIRECTORIES[project["type"]]
        add(files, sides, f"{directory}/{file['file_name']}", file["hashes"])

    for layer, sides in LAYERS.items():
        for entry in config.get(layer.replace("-", "_"), []):
            # The pack uses explicit file/directory inclusions, not glob rules.
            root = Path(entry)
            require(not any(c in entry for c in "*?[]!"),
                    f"Unsupported override glob: {entry}")
            require(root.exists(), f"Missing override: {root}")
            for path in ([root] if root.is_file() else sorted(root.rglob("*"))):
                if path.is_file():
                    add(files, sides, path.as_posix(), hashes(path.read_bytes()))
        root = Path(".pakku") / layer
        for path in sorted(root.rglob("*")):
            if path.is_file():
                add(files, sides, path.relative_to(root).as_posix(),
                    hashes(path.read_bytes()))
    return files


def actual_contents(archive, config, lock):
    files = {"client": {}, "server": {}}
    with ZipFile(archive) as pack:
        require(pack.testzip() is None, "Corrupt ZIP archive")
        names = [entry.filename for entry in pack.infolist() if not entry.is_dir()]
        require(len(names) == len(set(names)), "Duplicate ZIP entries")
        manifest = json.loads(pack.read("modrinth.index.json"))
        require(manifest["formatVersion"] == 1 and manifest["game"] == "minecraft",
                "Unexpected Modrinth format")
        require(manifest["name"] == config["name"], "Pack name mismatch")
        require(manifest["versionId"] == config["version"], "Pack version mismatch")
        require(manifest["dependencies"] == {
            "minecraft": lock["mc_versions"][0], **lock["loaders"]
        }, "Minecraft/loader version mismatch")
        for file in manifest["files"]:
            env = file.get("env", {})
            require(all(env.get(side, "required") in {"required", "unsupported"}
                        for side in files), f"Unexpected optional file: {file['path']}")
            require(file["downloads"], f"No download URL: {file['path']}")
            add(files, [side for side in files
                        if env.get(side, "required") == "required"],
                file["path"], file["hashes"])
        for name in names:
            if name == "modrinth.index.json":
                continue
            layer, separator, path = name.partition("/")
            require(separator and layer in LAYERS, f"Unexpected ZIP entry: {name}")
            add(files, LAYERS[layer], path, hashes(pack.read(name)))
    return files


def validate_quests():
    """Check IDs and dependencies in the JSON-compatible quest chapters."""
    graph = {}
    ids = set()
    for path in Path("config/ftbquests/quests/chapters").glob("*.snbt"):
        chapter = json.loads(path.read_text())
        for quest in chapter["quests"]:
            for obj in [quest, *quest["tasks"], *quest.get("rewards", [])]:
                key = int(obj["id"], 16)
                require(key not in ids, f"Duplicate quest object ID in {path}: {key:016X}")
                ids.add(key)
            graph[int(quest["id"], 16)] = [int(dep, 16) for dep in quest.get("dependencies", [])]

    for key, deps in graph.items():
        for dep in deps:
            require(dep in graph, f"Quest {key:016X} has unknown dependency {dep:016X}")
    try:
        TopologicalSorter(graph).prepare()
    except CycleError as error:
        cycle = " -> ".join(f"{key:016X}" for key in error.args[1])
        raise SystemExit(f"Quest dependency cycle: {cycle}") from error


def main():
    validate_quests()
    config = json.loads(Path("pakku.json").read_text())
    lock = json.loads(Path("pakku-lock.json").read_text())
    expected = expected_contents(config, lock)
    actual = actual_contents(sys.argv[1], config, lock)
    errors = []
    for side in expected:
        want, got = expected[side], actual[side]
        errors += [f"{side}: missing {path}" for path in sorted(want.keys() - got.keys())]
        errors += [f"{side}: unexpected {path}" for path in sorted(got.keys() - want.keys())]
        for path in sorted(want.keys() & got.keys()):
            common = want[path].keys() & got[path].keys()
            if not common.intersection({"sha1", "sha512"}) or any(
                want[path][key].lower() != got[path][key].lower() for key in common
            ):
                errors.append(f"{side}: hash mismatch {path}")
        print(f"{side}: {len(want)} expected, {len(got)} exported")
    if errors:
        raise SystemExit("\n".join(errors))
    print("Pack validation passed")


if __name__ == "__main__":
    main()
