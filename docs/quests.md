# Quests

Magic introduces spellcasting, alchemy and the pack's custom recipes. Players can use every mechanic without opening the quest book.

- Use native FTB Quests files in `config/ftbquests/quests/`. Preserve quest, task and reward IDs when editing existing quests.
- Keep chapters accessible and dependencies meaningful. Flexible progression records out-of-order progress.
- Item tasks detect possession without consuming items. Rewards are manually claimed, once per FTB team by default.
- Use curated item rewards, not XP, loot crates or repeatable economic rewards. Bountiful remains the repeatable contract system.
- Checkmark tasks are optional self-reported demonstrations where a reliable native detector is unavailable.

## Dependencies

Pakku locks FTB Quests 2001.4.22, FTB Library 2001.2.13, FTB Teams 2001.3.2 and FTB XMod Compat 2.1.3 for Forge 1.20.1. XMod Compat provides JEI integration.

Keep chapter files in the JSON-compatible subset of SNBT. Run `python3 scripts/validate-pack.py <pack.mrpack>` after exporting with Pakku. It checks quest, task and reward IDs, missing dependencies and dependency cycles alongside the archive contents.

Bottled Mana checks the regular potion's `Potion` tag and ignores extra NBT. The native item task matches one potion ID. Mana II still works in both recipe branches, which depend on The Alchemist.

Open Parties and Claims recognises FTB Teams as a party provider. Keep the existing primary party system. Check access to claims separately from quest reward sharing.

## In-game checks

Client, dedicated server and multiplayer checks are pending. Archive validation cannot verify gameplay.

- Launch a fresh client and dedicated server with the locked pack; open Magic and confirm all 20 nodes load, show their intended icons and fit without overlap.
- Verify scroll matching with real spell NBT and the spellbook equip advancement with different books.
- Verify Mana I detection (a plain water bottle, ordinary potion and Mana II must not pass this particular task). Confirm both Mana I and II recipes produce Warp Dust and Infused Plates.
- Complete and claim rewards out of order; verify tasks do not consume items and no rewards complete another item task.
- Test solo and two-player FTB team claiming, including leaving and rejoining, with Open Parties and Claims still managing claims. Check that joining an FTB team alone does not grant access to an existing protected claim.
- Confirm Dead King kill credit, optional checkmarks, persistence after reconnect and the JEI links.

No custom progression hooks or reward generators are used.
