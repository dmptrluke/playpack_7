# Bounty simulation

Run with Node.js 20+ and unzip. Fetch the locked mods using Pakku first.

```sh
node scripts/simulate-bounties.mjs --self-test
node scripts/simulate-bounties.mjs --jar mods/Bountiful-6.0.4+1.20.1-forge.jar --count 100000 > /tmp/bounties.json
node scripts/simulate-bounties.mjs --jar mods/Bountiful-6.0.4+1.20.1-forge.jar --decrees pp7_engineer,pp7_builder --rep 0 --rep 30 --objective-modifier=-20
```

Repeat --jar for other resource-providing jars. With no jars, only config-defined decrees are simulated. By default each loaded decree is tested individually; repeat --decrees with comma-separated IDs for mixed boards. Output includes sample and worst-priced contracts, frequencies, nominal worth ratios, modded composition and warnings.

An optional --registry JSON file supplies items and entities (arrays of IDs), tags (map of tag IDs without # to arrays of item IDs), and mods (array of mod IDs). Without registry data, literal IDs are assumed valid and unresolved tag entries are excluded with warnings. Resource packs/datapack ordering, overlapping Kudzu JSON graft semantics, actual completion behaviour, RNG identity, and exact shipped bytecode parity require further validation. This models the 1.20.1 upstream generator at 66e5a499a4cbf77a4d1baf6af65e902363714af3, not a decompiled 6.0.4 jar. Nominal worth ratios are not actual recipe or economic valuations.
