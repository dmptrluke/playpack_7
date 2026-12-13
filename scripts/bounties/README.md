# Bountiful V2 authoring

All development inputs stay under scripts; no generated content is installed until the complete economy is reviewed.

The branch audit collects the locked recipes and generates an indexed catalogue with eight profession-specific candidate lists, raw recipes by output, tag definitions and direct input relationships. Download the bounty-catalogue artifact and extract it. Candidate IDs are not a live registry.

Author each profession independently in scripts/bounties/<profession>.json:

```json
{
  "objectives": [{"id": "create:shaft", "amount": [4, 64]}],
  "rewards": [{"id": "create:andesite_casing", "amount": [1, 8], "rarity": "UNCOMMON"}]
}
```

Use values.json as the one canonical valuation source (initial values migrated from bounty-values.json); each item specifies worth, tier and optionally recipe/rationale. Entries may specify type (item, entity, item_tag), value (alias key), rarity, weight, time, name, forbids (item IDs or #tag IDs). shared.json is an optional array of reward entries.

```sh
python3 scripts/bounty-workbench.py index /tmp/catalogue /tmp/evidence
python3 scripts/bounty-workbench.py build scripts/bounties /tmp/bountiful --evidence /tmp/evidence
python3 scripts/bounty-workbench.py matrix /tmp/bountiful mods/Bountiful-6.0.4+1.20.1-forge.jar /tmp/matrix.json
```

Use a fresh staging directory, and --require-all for final builds. The matrix tests every single, pair and triple decree combination at rep 0, 15 and 30. It reports nominal ratios, modded composition, quantity/rarity frequencies and worst examples via the simulator.

Common defaults: -20% objectives, stock reputation, 6000 additional ticks, expiry on, one reward (stock max=2 produces two on half of contracts, not occasionally), stock board update/generation. Exclude all resource-defined pools/decrees using regex .+; config files load independently. Final installation requires replacing the entire old config/bountiful directory, not overlaying it.

Direct reverse-crafting exclusions are generated across the currently authored professions for exact item ingredients. Tags, alternative recipes, conditions, indirect relationships, processing premiums, shared-pool rates on mixed boards and profitable cycles still need review. Do not mechanically price food or rare regional resources using only crafting cost. A candidate list is a discovery aid, not an approved pool.
