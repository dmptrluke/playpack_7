#!/usr/bin/env python3
"""Collect recipe evidence from the locked pack; never infer runtime registry validity."""
import argparse
import concurrent.futures
import hashlib
import json
import re
import time
import urllib.request
from urllib.parse import quote, urlsplit, urlunsplit
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

DATA = re.compile(r"data/([^/]+)/(recipes|tags/items)/(.+)\.json$")
LANG = re.compile(r"assets/([^/]+)/lang/en_us\.json$")
FOCUS = {
    "create:andesite_alloy", "create:andesite_casing", "create:shaft",
    "create:cogwheel", "create:large_cogwheel", "create:whisk",
    "create:fluid_pipe", "create:belt_connector", "create:precision_mechanism",
    "mekanism:basic_universal_cable", "mekanism:basic_control_circuit",
    "mekanism:advanced_control_circuit", "mekanism:alloy_infused",
    "thermal:rf_coil", "thermal:machine_frame", "thermal:redstone_servo",
    "thermal:bronze_ingot", "thermal:invar_ingot", "thermal:electrum_ingot",
    "ae2:logic_processor", "ae2:fluix_crystal", "ae2:quartz_fiber",
    "industrialforegoing:plastic", "tconstruct:seared_brick",
    "buildinggadgets2:gadget_building", "movingelevators:elevator_block",
    "waystones:warp_dust", "darkutils:infused_plate", "rftoolsbuilder:builder",
}


def download(file, cache):
    name = file["file_name"]
    if Path(name).name != name:
        raise ValueError("Unsafe lockfile filename")
    path = cache / name
    hashes = file["hashes"]
    algorithm = "sha512" if "sha512" in hashes else "sha1"

    def verified(p):
        with p.open("rb") as stream:
            return hashlib.file_digest(stream, algorithm).hexdigest() == hashes[algorithm]

    if path.is_file() and verified(path):
        return path
    tmp = path.with_suffix(".part")
    for attempt in range(3):
        try:
            url = urlsplit(file["url"])
            encoded = urlunsplit(url._replace(path=quote(url.path, safe="/%:@!request = urllib.request.Request(file["url"], headers={"User-Agent": "PlayPack7-recipe-audit/1.0"})\'()*+,;=")))
            request = urllib.request.Request(encoded, headers={"User-Agent": "PlayPack7-recipe-audit/1.0"})
            with urllib.request.urlopen(request, timeout=60) as response, tmp.open("wb") as stream:
                while chunk := response.read(1024 * 1024):
                    stream.write(chunk)
            if not verified(tmp):
                raise ValueError("Hash mismatch: " + name)
            tmp.replace(path)
            return path
        except Exception:
            tmp.unlink(missing_ok=True)
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def output_ids(value):
    """Recognise common output shapes; retain raw JSON for everything else."""
    if isinstance(value, str):
        return {value} if ":" in value else set()
    if isinstance(value, list):
        return set().union(*(output_ids(v) for v in value))
    if isinstance(value, dict):
        result = set()
        for key in ("item", "id", "stack", "result", "results", "output", "outputs", "byproduct"):
            if key in value:
                result.update(output_ids(value[key]))
        return result
    return set()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/pp7-jars"))
    parser.add_argument("--output", type=Path, default=Path("/tmp/pp7-catalogue"))
    parser.add_argument("--local-only", action="store_true")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    lock = json.loads(Path("pakku-lock.json").read_text())
    files = [f for p in lock["projects"] if p["type"] == "MOD" for f in p["files"]]
    records, tags, names, errors, sources, disabled = [], [], [], [], [], []

    def obtain(file):
        if args.local_only and not (args.cache / file["file_name"]).is_file():
            raise FileNotFoundError(file["file_name"])
        if args.local_only:
            p = args.cache / file["file_name"]
            algo = "sha512" if "sha512" in file["hashes"] else "sha1"
            with p.open("rb") as stream:
                if hashlib.file_digest(stream, algo).hexdigest() != file["hashes"][algo]:
                    raise ValueError("Hash mismatch: " + p.name)
            return p
        return download(file, args.cache)

    def ingest(path, data, source):
        m = DATA.fullmatch(path)
        if m:
            ns, kind, name = m.groups()
            row = {"id": ns + ":" + name, "source": source, "data": data}
            (records if kind == "recipes" else tags).append(row)
        elif LANG.fullmatch(path):
            for key, label in data.items():
                if key.startswith(("item.", "block.", "entity.")):
                    names.append({"key": key, "label": label, "source": source})

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(obtain, f): f for f in files}
        for future in concurrent.futures.as_completed(futures):
            f = futures[future]
            try:
                path = future.result()
                with ZipFile(path) as jar:
                    for name in jar.namelist():
                        if DATA.fullmatch(name) or LANG.fullmatch(name):
                            try:
                                raw = jar.read(name)
                                if not raw.strip() and DATA.fullmatch(name) and "/recipes/" in name:
                                    disabled.append({"source": path.name, "path": name, "reason": "empty recipe resource; no recipe JSON"})
                                    continue
                                ingest(name, json.loads(raw), path.name)
                            except (ValueError, TypeError) as exc:
                                errors.append({"source": path.name, "path": name, "error": str(exc),
                                               "preview": raw[:160].decode("utf-8", errors="replace")})
                sources.append(path.name)
            except Exception as exc:
                errors.append({"source": f["file_name"], "error": str(exc)})

    overrides = []
    for root in (Path("config/paxi/datapacks"), Path("kubejs/data")):
        for path in sorted(root.rglob("*.json")):
            parts = path.parts
            if "data" not in parts:
                continue
            relative = "/".join(parts[parts.index("data"):])
            if DATA.fullmatch(relative):
                ingest(relative, json.loads(path.read_text()), str(path))
                overrides.append(str(path))
    scripts = {str(p): p.read_text() for p in sorted(Path("kubejs/server_scripts").rglob("*.js"))}
    unification = {str(p): json.loads(p.read_text()) for p in sorted(Path("config/almostunified").glob("*.json"))}

    def save(name, value):
        (args.output / name).write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")

    records.sort(key=lambda x: (x["id"], x["source"]))
    tags.sort(key=lambda x: (x["id"], x["source"]))
    names.sort(key=lambda x: (x["key"], x["source"]))
    save("recipes.json", records)
    save("item-tags.json", tags)
    save("translation-candidates.json", names)
    save("pack-transformations.json", {"overrides": overrides, "kubejs": scripts, "almost_unified": unification})
    focus = []
    for row in records:
        recipe = row["data"]
        outputs = set().union(*(output_ids(recipe.get(k)) for k in ("result", "results", "output", "outputs", "byproduct")))
        if outputs & FOCUS:
            focus.append(row)
    save("focus-recipes.json", focus)
    summary = {"locked_mods": len(files), "verified_jars": len(sources), "recipes": len(records),
               "item_tags": len(tags), "translation_candidates": len(names), "pack_overrides": len(overrides),
               "recipe_types": dict(Counter(r["data"].get("type", "unknown") for r in records)),
               "verified_sources": sorted(sources),
               "empty_recipe_resources": sorted(disabled, key=lambda e: (e["source"], e["path"])),
               "errors": sorted(errors, key=lambda e: (e["source"], e.get("path", "")))}
    save("summary.json", summary)
    print(json.dumps({k: v for k, v in summary.items() if k not in {"verified_sources", "recipe_types"}}, indent=2))
    print("Focused recipe evidence:")
    for row in focus:
        print(json.dumps(row, separators=(",", ":")))
    if errors:
        raise SystemExit("Incomplete catalogue; inspect summary.json")


if __name__ == "__main__":
    main()
