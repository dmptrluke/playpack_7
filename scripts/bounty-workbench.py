#!/usr/bin/env python3
"""Offline authoring workbench for PlayPack's Bountiful economy."""
import argparse
import itertools
import json
import math
import re
import subprocess
from collections import defaultdict
from pathlib import Path

PROFESSIONS = {
    "farmer": "Farmer", "chef": "Chef", "engineer": "Engineer",
    "metallurgist": "Metallurgist", "artisan": "Artisan", "curator": "Curator",
    "adventurer": "Adventurer", "arcanist": "Arcanist", "naturalist": "Naturalist",
}
FOOD = "farmersdelight culturaldelights rusticdelight oceansdelight mynethersdelight ends_delight brewinandchewin abnormals_delight neapolitan miners_delight"
NATURE = "atmospheric environmental windswept autumnity upgrade_aquatic buzzier_bees neapolitan berry_good friendsandfoes crittersandcompanions"
TECH = "create createaddition createappliedkinetics ae2 mekanism mekanismgenerators thermal powah industrialforegoing pipez xnet tconstruct rftoolsbase"
DOMAINS = {
    "farmer": (FOOD + " " + NATURE + " supplementaries thermal", r"seed|sapling|fruit|berry|berries|bean|crop|cabbage|tomato|onion|rice|corn|cucumber|eggplant|pepper|cotton|flax|mint|vanilla|cherr|plum|chestnut|ginger|avocado|banana|adzuki|compost|fertili|feed|egg|syrup|sap|coffee|truffle|straw"),
    "chef": (FOOD + " " + NATURE + " create", r".+"),
    "engineer": (TECH, r"casing|alloy|mechanism|shaft|cogwheel|gear|sheet|plate|rod|wire|coil|servo|circuit|capacitor|cable|pipe|transporter|connector|processor|fiber|crystal|rubber|plastic|dielectric|motor|pump|filter|belt|whisk|funnel|chute|depot|basin|press|mill|mixer|saw|wrench|frame|basic|starter|seared|grout"),
    "metallurgist": (TECH, r"ingot|dust|nugget|sheet|plate|gear|rod|wire|raw_|crushed|ore|clump|shard|grout|seared|scorched|brick|ruby|sapphire|fluorite|cinnabar|niter|sulfur"),
    "artisan": ("supplementaries amendments clayworks woodworks quark valhelsia_furniture mcwbridges interiors bellsandwhistles create copycats storagedrawers exposure darkutils", r"brick|tile|boards|bookshelf|cabinet|lantern|lamp|sconce|rope|jar|sign|frame|shelf|candle|table|chair|bench|drawer|toolbox|canvas|paper|ink|ash|glass|pot|chest|casing|seat|window|mosaic"),
    "adventurer": ("friendsandfoes creeperoverhaul endermanoverhaul savage_and_ravage windswept upgrade_aquatic irons_spellbooks immersive_aircraft travelersbackpack exposure supplementaries waystones environmental autumnity", r"tooth|claw|feather|shell|spore|fragment|hide|flesh|ink|film|camera|compass|quill|rope|arrow|backpack|glider|propeller|hull|map|scroll|pouch|bedroll|boots|lens|charm|trophy"),
    "curator": ("etched exposure plushie_buddies gallery darkpaintings supplementaries quark windswept environmental berry_good neapolitan friendsandfoes upgrade_aquatic idas", r"disc|film|camera|album|plushie|fabric|thread|stuffing|needle|label|painting|globe|ink|clock|radio|boombox|jukebox|frame|lightroom"),
    "arcanist": ("irons_spellbooks waystones darkutils savage_and_ravage friendsandfoes upgrade_aquatic", r"rune|essence|ink|vellum|scroll|book|orb|pearl|powder|dust|plate|mana|potion|crystal|salvage|charm|staff|cauldron|anvil|shard|fragment"),
    "naturalist": (NATURE + " supplementaries culturaldelights rusticdelight thermal", r"sapling|flower|crocus|blossom|fern|moss|coral|kelp|seagrass|driftwood|log|fruit|berry|berries|seed|mint|aloe|fungus|mushroom|sap|syrup|fluff|shell|goo|hair|feather|truffle|cattail|wild|husk|flax"),
}
EXCLUDED = re.compile(r"creative|debug|spawn_egg|netherite|enderium|nitro|ultimate|atomic|antimatter|singularity|antiproton|256k|64k|elite_|^infused_plate$|^warp_dust$|^builder$|^shape_card|^gadget_|^dragon_egg|^dragon_meat|^dragon_tooth|^dragon_leg|^dragon_breath|^shulker|^raw_dragon|^roasted_dragon|^enderman_gristle|^end_stove")
NONITEM = re.compile(r"^potted_|^wall_|_wall$|_crop$|_leaves$|_stem$|_fluid$|_portal$|_spawn_egg$|_projectile$|_tooltip$")
ID = re.compile(r"^[a-z0-9_.-]+:[a-z0-9_./-]+$")
RARITY = ("COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY")
SETTINGS = {"boardUpdateFrequency": 45, "boardGenFrequency": 2,
            "flatBonusTimePerBounty": 6000, "shouldBountiesHaveTimersAndExpire": True,
            "dataPackExclusions": ["bounty_pools/.+", "bounty_decrees/.+"],
            "objectiveModifier": -20, "maxNumRewards": 1, "showCompletionToast": True}


def read(p):
    return json.loads(Path(p).read_text())


def write(p, data):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def output_stacks(value):
    if isinstance(value, str):
        if ID.fullmatch(value):
            yield {"item": value, "count": 1}
    elif isinstance(value, list):
        for v in value:
            yield from output_stacks(v)
    elif isinstance(value, dict):
        if isinstance(value.get("item"), str) and ID.fullmatch(value["item"]):
            yield {"item": value["item"], "count": value.get("count", 1),
                   **({"chance": value["chance"]} if "chance" in value else {})}
        else:
            for key in ("stack", "result", "results", "output", "outputs", "byproduct"):
                if key in value:
                    yield from output_stacks(value[key])


def ingredient_refs(value):
    if isinstance(value, list):
        for v in value:
            yield from ingredient_refs(v)
    elif isinstance(value, dict):
        for key, v in value.items():
            if key in ("item", "tag") and isinstance(v, str) and ID.fullmatch(v):
                yield ("#" if key == "tag" else "") + v
            elif isinstance(v, (dict, list)):
                yield from ingredient_refs(v)


def variants(row):
    data = row["data"]
    if data.get("type") == "forge:conditional":
        for entry in data.get("recipes", []):
            if isinstance(entry.get("recipe"), dict):
                yield {**row, "data": entry["recipe"], "outer_conditions": entry.get("conditions", [])}
    else:
        yield row


def index(audit, output):
    names, recipes, tags, reverse = {}, defaultdict(list), defaultdict(list), defaultdict(set)
    for row in read(audit / "translation-candidates.json"):
        parts = row["key"].split(".")
        if len(parts) == 3 and parts[0] in ("item", "block", "entity"):
            ident = parts[1] + ":" + parts[2]
            if ID.fullmatch(ident):
                key = ("entity/" if parts[0] == "entity" else "item/") + ident
                names.setdefault(key, {"name": row["label"], "translation_kind": parts[0], "source": row["source"]})
    input_evidence = defaultdict(set)
    raw = read(audit / "recipes.json")
    # Paxi/KubeJS files supersede matching JAR IDs in this static view.
    # Other overlapping resource IDs are deliberately retained as alternatives.
    overrides = {row["id"] for row in raw if row["source"].startswith(("config/paxi/", "kubejs/"))}
    removed = {"waystones:warp_dust"}
    for outer in raw:
        if outer["id"] in removed or (outer["id"] in overrides and not outer["source"].startswith(("config/paxi/", "kubejs/"))):
            continue
        for row in variants(outer):
            data = row["data"]
            outputs = list(output_stacks([data[k] for k in ("result", "results", "output", "outputs", "byproduct") if k in data]))
            if any(x["item"] == "quark:blackstone_furnace" for x in outputs):
                continue
            ingredients = sorted(set(ingredient_refs({k: data[k] for k in ("key", "ingredients", "ingredient", "input", "itemInput", "cast", "sequence") if k in data})))
            for ingredient in ingredients:
                if not ingredient.startswith("#"):
                    input_evidence[ingredient].add(row["id"])
            for stack in outputs:
                ident = stack["item"]
                key = "item/" + ident
                recipes[ident].append({**row, "output": stack, "ingredient_refs": ingredients})
                names.setdefault(key, {"name": ident, "translation_kind": "recipe_output", "source": row["source"]})
                reverse[ident].update(x for x in ingredients if x != ident)
    for row in read(audit / "item-tags.json"):
        tags[row["id"]].append(row)
    # An input reference is weaker evidence than a registered item or output.
    for ident, refs in input_evidence.items():
        if "item/" + ident not in names:
            names["item/" + ident] = {"name": ident, "translation_kind": "recipe_input_only",
                                      "source": "recipe input reference", "recipe_inputs": sorted(refs)}
    write(output / "items.json", names)
    write(output / "recipes-by-output.json", recipes)
    write(output / "tags-by-id.json", tags)
    write(output / "direct-inputs.json", {k: sorted(v) for k, v in reverse.items()})
    counts = {}
    for profession, (namespaces, pattern) in DOMAINS.items():
        candidates = []
        for key, row in sorted(names.items()):
            kind, ident = key.split("/", 1)
            ns, path = ident.split(":", 1)
            if ns not in namespaces.split() or EXCLUDED.search(path):
                continue
            if kind == "entity":
                if profession not in ("adventurer", "arcanist"):
                    continue
            elif NONITEM.search(path) or not re.search(pattern, path):
                continue
            if profession == "chef" and (row["translation_kind"] == "block" or re.search(r"_crate$|_bag$|_knife$|_seeds$|_sapling$|_boat$|_disc|_pattern|_sherd|_armor", path)):
                continue
            candidates.append({"id": ident, "type": kind, **row,
                               "recipes": sorted({x["id"] for x in recipes[ident]}),
                               "recipe_count": len(recipes[ident])})
        write(output / "professions" / (profession + ".json"), candidates)
        counts[profession] = len(candidates)
    shortlist_path = Path(__file__).with_name("bounties") / "shortlists.json"
    anchors_path = shortlist_path.with_name("values.json")
    if shortlist_path.exists() and anchors_path.exists():
        anchors = read(anchors_path)["items"]
        missing = []
        for profession, ids in read(shortlist_path).items():
            shortlist = []
            for ident in ids:
                evidence = names.get("item/" + ident)
                if (evidence is None and not ident.startswith("minecraft:")) or (evidence and evidence["translation_kind"] == "recipe_input_only"):
                    missing.append({"profession": profession, "id": ident, "reason": "missing direct evidence" if evidence is None else "recipe input only"})
                shortlist.append({"id": ident, "value": anchors[ident],
                                  "evidence": evidence, "recipe_ids": sorted({x["id"] for x in recipes[ident]})})
            write(output / "shortlists" / (profession + ".json"), shortlist)
        for profession, ids in read(shortlist_path.with_name("combat-candidates.json")).items():
            rows = [{"id": ident, "type": "entity", "value": anchors[ident], "evidence": names.get("entity/" + ident)} for ident in ids]
            write(output / "shortlists" / (profession + "-combat.json"), rows)
            missing.extend({"profession": profession, "id": r["id"], "reason": "missing entity evidence"} for r in rows if r["evidence"] is None)
        shared = read(shortlist_path.with_name("shared-candidates.json"))
        write(output / "shortlists" / "shared.json", [{"id": ident, "value": anchors[ident], "evidence": names.get("item/" + ident)} for ident in shared])
        write(output / "shortlist-unverified.json", missing)
        print("Shortlist IDs needing confirmation:", len(missing))
    summary = {"candidate_ids": len(names), "recipe_outputs": len(recipes),
               "profession_candidates": counts,
               "limitations": "Static candidates only; conditions, tags, registry and runtime transformations require Forge verification."}
    write(output / "summary.json", summary)
    print(json.dumps(summary, indent=2))


def build(source, output, evidence=None, require_all=False):
    values = read(source / "values.json")
    entries = values["items"]
    professions = {}
    selection = source / "active.json"
    active = read(selection) if selection.exists() else list(PROFESSIONS)
    if (not isinstance(active, list) or not active
            or any(not isinstance(key, str) or key not in PROFESSIONS for key in active)
            or len(set(active)) != len(active)):
        raise ValueError("Invalid active profession selection")
    for key in active:
        p = source / (key + ".json")
        if p.exists():
            professions[key] = read(p)
    if not professions or ((selection.exists() or require_all) and set(professions) != set(active)):
        raise ValueError("Missing profession definitions")
    if output.exists() and any(output.iterdir()):
        raise ValueError("Use an empty staging directory; never overwrite live config")
    indexed = read(evidence / "items.json") if evidence else None
    direct = read(evidence / "direct-inputs.json") if evidence else {}
    tags = read(evidence / "tags-by-id.json") if evidence else {}
    warnings = set()
    pools = {}
    def entry(row, side):
        ident = row["id"]
        kind = row.get("type", "item")
        if kind not in ("item", "entity", "item_tag") or (side == "rewards" and kind != "item"):
            raise ValueError("Unsupported bounty type: " + kind)
        if not ID.fullmatch(ident):
            raise ValueError("Invalid identifier: " + ident)
        if EXCLUDED.search(ident.split(":", 1)[1]):
            raise ValueError("Excluded progression item: " + ident)
        key = row.get("value", ("#" if kind == "item_tag" else "") + ident)
        if key not in entries:
            raise ValueError("Missing canonical value: " + key)
        value = entries[key]
        if value.get("tier") not in ("early", "mid"):
            raise ValueError("Outside tier ceiling: " + key)
        worth = value["worth"]
        lo, hi = row["amount"]
        if not isinstance(worth, (int, float)) or not math.isfinite(worth) or worth <= 0:
            raise ValueError("Bad unit worth: " + key)
        if not all(type(x) is int for x in (lo, hi)) or not 1 <= lo <= hi <= 256:
            raise ValueError("Bad quantity range: " + ident)
        rarity = row.get("rarity", "COMMON")
        weight = row.get("weight", 1)
        if rarity not in RARITY or not isinstance(weight, (int, float)) or not math.isfinite(weight) or weight <= 0:
            raise ValueError("Bad rarity or weight: " + ident)
        if kind == "item_tag":
            if indexed is not None and ident not in tags:
                warnings.add("Tag absent from static index: " + ident)
        elif indexed is not None and kind + "/" + ident not in indexed and not ident.startswith("minecraft:"):
            warnings.add("ID absent from static index: " + kind + "/" + ident)
        result = {"type": kind, "content": ident, "amount": {"min": lo, "max": hi}, "unitWorth": worth}
        if rarity != "COMMON":
            result["rarity"] = rarity
        if weight != 1:
            result["weightMult"] = weight
        if kind == "entity":
            result["timeMult"] = row.get("time", 2)
        elif "time" in row:
            result["timeMult"] = row["time"]
        if "name" in row:
            result["name"] = row["name"]
        if "forbids" in row:
            result["forbids"] = [{"type": "item_tag" if f.startswith("#") else "item", "content": f.lstrip("#")} for f in row["forbids"]]
        return result
    for key, profession in professions.items():
        for side, suffix in (("objectives", "objs"), ("rewards", "rews")):
            rows = profession[side]
            compiled = {}
            for row in rows:
                e = entry(row, side)
                ident = e["type"] + "_" + e["content"].replace(":", "_").replace("/", "_")
                if ident in compiled:
                    raise ValueError("Duplicate entry: " + key + "/" + side + "/" + ident)
                compiled[ident] = e
            if not compiled:
                raise ValueError("Empty pool: " + key + "/" + side)
            pools["pp7_" + key + "_" + suffix] = compiled
    shared_path = source / "shared.json"
    if shared_path.exists():
        shared = {}
        for row in read(shared_path):
            e = entry(row, "rewards")
            if e["content"] in shared:
                raise ValueError("Duplicate shared reward: " + e["content"])
            shared[e["content"]] = e
        if shared:
            # Custom pools are not normalized by Bountiful. Match roughly 7.5%
            # of common-weight reward selections on a single-profession board.
            typical = sum(sum(e.get("weightMult", 1) * (0.5 ** RARITY.index(e.get("rarity", "COMMON"))) for e in pools["pp7_" + key + "_rews"].values()) for key in professions) / len(professions)
            shared_weight = sum(e.get("weightMult", 1) * (0.5 ** RARITY.index(e.get("rarity", "COMMON"))) for e in shared.values())
            for e in shared.values():
                e["weightMult"] = round(e.get("weightMult", 1) * typical * 0.075 / 0.925 / shared_weight, 6)
            pools["pp7_shared_rews"] = {k.replace(":", "_").replace("/", "_"): v for k, v in shared.items()}
    # Guard reverse manufacture: never demand finished output and give its direct
    # input. Compare exact item IDs and exact delivery-tag IDs only; other
    # material equivalences and indirect paths are flagged for manual review.
    all_rewards = [e for pool, rows in pools.items() if pool.endswith("_rews") for e in rows.values()]
    for pool, rows in pools.items():
        if not pool.endswith("_objs"):
            continue
        for e in rows.values():
            refs = set(direct.get(e["content"], []))
            forbids = {(f["type"], f["content"]) for f in e.get("forbids", [])}
            for r in all_rewards:
                if r["content"] in refs:
                    forbids.add(("item", r["content"]))
            if forbids:
                e["forbids"] = [{"type": k, "content": v} for k, v in sorted(forbids)]
    for key, rows in pools.items():
        write(output / "bounty_pools" / (key + ".json"), {"replace": True, "content": rows})
    for key in professions:
        prefix = "pp7_" + key
        rewards = [prefix + "_rews"]
        if "pp7_shared_rews" in pools:
            rewards.append("pp7_shared_rews")
        write(output / "bounty_decrees" / (prefix + ".json"),
              {"replace": True, "name": PROFESSIONS[key], "objectives": [prefix + "_objs"], "rewards": rewards})
    write(output / "bountiful.json", SETTINGS)
    for w in sorted(warnings):
        print("WARNING:", w)
    print("Staged", len(professions), "professions,", sum(len(x) for x in pools.values()), "entries")
    if warnings:
        raise ValueError("Unresolved candidate IDs: verify before promoting")


def matrix(config, jar, output, count):
    names = sorted(p.stem for p in (config / "bounty_decrees").glob("*.json"))
    groups = [c for n in (1, 2, 3) for c in itertools.combinations(names, n)]
    cmd = ["node", "scripts/simulate-bounties.mjs", "--config", str(config), "--jar", str(jar),
           "--count", str(count), "--samples", "2", "--rep", "0", "--rep", "15", "--rep", "30"]
    for group in groups:
        cmd += ["--decrees", ",".join(group)]
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w") as f:
        subprocess.run(cmd, stdout=f, check=True)
    data = read(output)
    print("Simulated", sum(r["count"] for r in data["results"]), "contracts in", len(data["results"]), "scenarios")
    failures = [r for r in data["results"] if r["counts"]["emptyObjective"] or r["counts"]["emptyReward"] or r["counts"]["sameItemBothSides"]]
    if failures:
        raise ValueError("Empty or self-exchange contracts in " + str(len(failures)) + " scenarios")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("index")
    p.add_argument("audit", type=Path)
    p.add_argument("output", type=Path)
    p = sub.add_parser("build")
    p.add_argument("source", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--evidence", type=Path)
    p.add_argument("--require-all", action="store_true")
    p = sub.add_parser("matrix")
    p.add_argument("config", type=Path)
    p.add_argument("jar", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--count", type=int, default=5000)
    args = parser.parse_args()
    if args.command == "index":
        index(args.audit, args.output)
    elif args.command == "build":
        build(args.source, args.output, args.evidence, args.require_all)
    else:
        matrix(args.config, args.jar, args.output, args.count)


if __name__ == "__main__":
    main()
