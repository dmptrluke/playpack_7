#!/usr/bin/env python3
"""Check the effective client and server contents of the Pakku Modrinth export."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile


LAYERS = {
    "overrides": ("client", "server"),
    "client-overrides": ("client",),
    "server-overrides": ("server",),
}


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
    directories = {
        "MOD": "mods",
        "SHADER": "shaderpacks",
        "RESOURCE_PACK": "resourcepacks",
        "DATA_PACK": config.get("paths", {}).get("data_packs", "datapacks"),
    }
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
        directory = directories[project["type"]]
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


def check_downloads(files, previous):
    known = {(file["url"], file["hashes"]["sha1"])
             for project in previous["projects"] for file in project["files"]}
    for file in files:
        for url in file["downloads"]:
            # Pakku URL-encodes the literal filenames in the lockfile.
            if (unquote(url), file["hashes"]["sha1"]) in known:
                continue
            print(f"Checking download for {file['path']}", flush=True)
            data = subprocess.check_output([
                "curl", "--globoff", "--fail", "--silent", "--show-error", "--location",
                "--proto", "=https", "--retry", "2", "--max-time", "90",
                "--user-agent", "PlayPack7/release-check", "--", url,
            ])
            require(len(data) == file["fileSize"], f"Download size mismatch: {url}")
            actual = hashes(data)
            for algorithm in ("sha1", "sha512"):
                require(actual[algorithm] == file["hashes"][algorithm],
                        f"Download {algorithm} mismatch: {url}")


def actual_contents(archive, config, lock, previous=None):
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
            for url in file["downloads"]:
                filename = urlsplit(url).path.rsplit("/", 1)[-1]
                require(unquote(filename) == PurePosixPath(file["path"]).name,
                        f"Download filename mismatch for {file['path']}: {url}")
            add(files, [side for side in files
                        if env.get(side, "required") == "required"],
                file["path"], file["hashes"])
        if previous is not None:
            check_downloads(manifest["files"], previous)
        for name in names:
            if name == "modrinth.index.json":
                continue
            layer, separator, path = name.partition("/")
            require(separator and layer in LAYERS, f"Unexpected ZIP entry: {name}")
            add(files, LAYERS[layer], path, hashes(pack.read(name)))
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--previous-lock", type=Path,
                        help="Fetch and verify new or changed downloads since this lockfile")
    args = parser.parse_args()
    previous = json.loads(args.previous_lock.read_text()) if args.previous_lock else None
    config = json.loads(Path("pakku.json").read_text())
    lock = json.loads(Path("pakku-lock.json").read_text())
    expected = expected_contents(config, lock)
    actual = actual_contents(args.archive, config, lock, previous)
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
