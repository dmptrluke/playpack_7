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

## Magic objectives

The chapter opens on Your First Spellbook. Each optional school uses its rune as proof of discovery. Scrolls store the spell ID and level, so matching a school by scroll would need a list of individual spells.

The Magic Progression datapack contains hidden advancements in `data/playpack/advancements/quests/magic/`. For an inventory match, list alternatives inside one item predicate. For separate criteria such as mana strengths and hostile mages, put all the criterion names in one requirements group. Each advancement records progress without granting a reward.

Bottled Mana accepts regular Mana I through IV. Only Mana I and II work in the Warp Dust and Infused Plate recipes. The two branches start at The Alchemist.

Keep Arcane Essence and Uncommon or better ink out of the rewards. Claiming either would complete another objective.

The Dead King retains quest ID `710100000000000A`. Forbidden Knowledge now tracks the Eldritch Manuscript under `7101000000000028`. Leave the retired Fast Vector Plate ID `7101000000000014` unused.

Open Parties and Claims recognises FTB Teams as a party provider. Keep the existing primary party system. Check access to claims separately from quest reward sharing.

## In-game checks

Client, dedicated server and multiplayer checks are pending. Archive validation cannot verify gameplay.

- Launch a fresh client and dedicated server with the locked pack; open Magic and confirm all 45 nodes load, show their intended icons and fit without overlap.
- Verify scroll matching with real spell NBT and the spellbook equip advancement with different books.
- Verify all four mana strengths. Water, unrelated potions, splash potions and lingering potions should fail. Confirm both Mana I and II recipes produce Warp Dust and Infused Plates.
- Try a single alternative for each multi-item objective. Defeat one qualifying mage. Check the eight rune quests independently.
- Load a beta.1 world and check existing progress, particularly Dead King credit and claimed rewards. Move items held before the update back into inventory to trigger the new advancements.
- Complete and claim rewards out of order; verify tasks do not consume items and no rewards complete another item task.
- Test solo and two-player FTB team claiming, including leaving and rejoining, with Open Parties and Claims still managing claims. Check that joining an FTB team alone does not grant access to an existing protected claim.
- Confirm Dead King kill credit, optional checkmarks, persistence after reconnect and the JEI links.

No custom progression hooks or reward generators are used.
