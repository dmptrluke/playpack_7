# Bounty valuation — working rules

- Use canonical values across all professions. Prices represent per-item cost after batch output, not the cost of the entire recipe.
- Prefer the cheapest realistic production route at the intended tier. Account for renewable inputs, alternate machines, catalysts, chance outputs and byproducts; do not treat tags or translations as proof of registry validity.
- Respect PlayPack's Paxi technology and magic gates. Building Gadgets requires invar, electrum gears and Thermal components; Moving Elevators requires bronze and RF coils; RFTools Builder requires invar, RF coils, servo, machine frame and ender pearl. Do not reward the finished Builder or quarry cards. Waystones warp dust and Dark Utilities infused plates require the alchemist cauldron; do not use them as early-game shortcuts.
- Almost Unified prefers Minecraft, KubeJS, Create, Farmer's Delight, Thermal, Mekanism, then Tinkers' Construct. Verify actual canonical outputs in a loaded game before choosing literal IDs. Prefer appropriate delivery tags only if their runtime contents have comparable values.
- Keep endgame materials and machines out of both sides. Numismatics currency remains unpriced until denomination and acquisition evidence is checked.
- Initial anchor proposals (not validated prices): cobblestone 5, logs 30, ordinary crops 35, coal 50, copper 75, iron 150, redstone 100, gold 250, emerald 1000, diamond 2000. Revisit these after comparing ore processing and renewal.

The catalogue script extracts exact locked JAR recipes, tag definitions, candidate translation keys and pack overrides; it does not resolve Forge conditions, generated recipes, Paxi ordering, Almost Unified, or KubeJS at runtime. Raw recipes and provenance are retained so manual valuations can be checked against them. Run after fetching mods or let the branch audit fetch and verify them. A partial download is a failed audit, not a complete catalogue.
