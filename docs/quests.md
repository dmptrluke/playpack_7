# Quests

PlayPack's quest book is a guide, not a progression gate. Magic is the first chapter and a prototype for the remaining chapters.

- Use native FTB Quests files in `config/ftbquests/quests/`. Preserve quest, task and reward IDs when editing existing quests.
- Keep chapters accessible and dependencies meaningful. Flexible progression records out-of-order progress.
- Item tasks detect possession without consuming items. Rewards are manually claimed, once per FTB team by default.
- Use curated item rewards, not XP, loot crates or repeatable economic rewards. Bountiful remains the repeatable contract system.
- Checkmark tasks are optional self-reported demonstrations where a reliable native detector is unavailable.

## Dependencies

FTB Quests 2001.4.22 (CurseForge project 289412), FTB Library and FTB Teams are needed on both sides. Add FTB XMod Compat (project 889915) for JEI integration. Architectury is already included.

If the FTB entries are not yet locked, use Pakku 1.6.0 from the repository root with CurseForge credentials configured:

```sh
pakku add prj --cf 289412
pakku add prj --cf 889915
pakku export
```

Inspect the lock diff for unrelated changes and duplicate Architectury installations. Run the existing archive validation on the export.

## Prototype acceptance

- Launch a fresh client and dedicated server with the locked pack; open Magic and confirm all 20 nodes load, show their intended icons and fit without overlap.
- Verify scroll matching with real spell NBT and the spellbook equip advancement with different books.
- Verify Mana I detection (a plain water bottle, ordinary potion and Mana II must not pass this particular task). Confirm both Mana I and II recipes produce Warp Dust and Infused Plates.
- Complete and claim rewards out of order; verify tasks do not consume items and no rewards complete another item task.
- Test solo and two-player FTB team claiming, including leaving and rejoining, with Open Parties and Claims still managing claims. FTB teams and existing claim parties are distinct.
- Confirm Dead King kill credit, optional checkmarks, persistence after reconnect and the JEI links.

No custom progression hooks or reward generators are used.
