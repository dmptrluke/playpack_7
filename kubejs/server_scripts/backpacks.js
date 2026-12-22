// requires: sophisticatedbackpacks

// Let the bag handle sleep without replacing the player's spawn or home bed.
ServerEvents.tags('block', event => {
    event.add('sleep_tight:laying_beds_blacklist', 'sophisticatedbackpacks:sleeping_bag');
});

ServerEvents.recipes(event => {
    event.forEachRecipe({ id: 'sophisticatedbackpacks:upgrade_base' }, recipe => {
        recipe.merge({ result: { item: 'sophisticatedbackpacks:upgrade_base', count: 4 } });
    });

    event.remove({ id: 'sophisticatedbackpacks:anvil_upgrade' });
    event.shaped('sophisticatedbackpacks:anvil_upgrade', ['A', 'B', 'C'], {
        A: 'minecraft:anvil',
        B: 'sophisticatedbackpacks:upgrade_base',
        C: '#forge:chests/wooden'
    }).id('sophisticatedbackpacks:anvil_upgrade');

    // Make drop protection available before the player fights the Wither.
    event.remove({ id: 'sophisticatedbackpacks:everlasting_upgrade' });
    event.shaped('sophisticatedbackpacks:everlasting_upgrade', ['OIO', 'IBI', 'OIO'], {
        O: 'minecraft:obsidian',
        I: '#forge:ingots/iron',
        B: 'sophisticatedbackpacks:upgrade_base'
    }).id('sophisticatedbackpacks:everlasting_upgrade');
});

ServerEvents.highPriorityData(event => {
    // Replace only the backpack rolls. The bonus chest already gives a leather backpack.
    const chests = [
        'abandoned_mineshaft', 'bastion_treasure', 'desert_pyramid', 'end_city_treasure',
        'nether_bridge', 'shipwreck_treasure', 'simple_dungeon', 'woodland_mansion'
    ];
    for (const chest of chests) {
        event.addJson('sophisticatedbackpacks:loot_tables/inject/chests/' + chest, {
            type: 'minecraft:chest',
            random_sequence: 'sophisticatedbackpacks:inject/chests/' + chest,
            pools: [{
                rolls: 1,
                conditions: [{ condition: 'minecraft:random_chance', chance: 0.06 }],
                entries: [{ type: 'minecraft:item', name: 'sophisticatedbackpacks:backpack' }]
            }]
        });
    }
});
