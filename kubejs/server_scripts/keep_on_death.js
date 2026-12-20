ServerEvents.tags('item', event => {
    // PlayPatches protects these items in the first two hotbar slots.
    event.add('playpack:keep_on_death', [
        '#forge:tools',
        '#forge:tools/ranged_weapon',
        '#constructs_casting:modifiable_magic/staff',
        '#irons_spellbooks:staff',
        '#tconstruct:modifiable/staffs',

        // Handheld tools and weapons missing from the shared tags.
        'minecraft:flint_and_steel',
        'minecraft:shears',
        'ae2:certus_quartz_cutting_knife',
        'ae2:nether_quartz_cutting_knife',
        'ae2:charged_staff',
        'ae2:matter_cannon',
        'constructs_casting:wand',
        'create:cardboard_sword',
        'create:potato_cannon',
        'endermanoverhaul:corrupted_blade',
        'irons_spellbooks:staff_of_the_nines',
        'mekanism:atomic_disassembler',
        'mekanism:flamethrower',
        'mekanism:meka_tool',
        'quark:hammer',
        'quark:trowel',
        'savage_and_ravage:wand_of_freezing',
        'supplementaries:slingshot',
        'tconstruct:flint_and_brick',
        'thermal:flux_drill',
        'thermal:flux_saw'
    ]);
});
