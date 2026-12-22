// requires: sophisticatedstorage

ServerEvents.recipes(event => {
    // Keep existing Iron Chests and their contents usable in upgraded worlds.
    event.remove({ mod: 'ironchests' });

    // Backpack upgrade bases are cheaper. Keep the two sets of upgrade costs independent.
    event.remove({ id: /^sophisticatedstorage:(backpack_.*_from_storage_|storage_.*_from_backpack_).*$/ });

    // These recipes bypass Sophisticated Core's disabled item check on Forge 1.20.1.
    event.remove({ id: 'sophisticatedstorage:tank' });
    event.remove({ id: 'sophisticatedcore:ender_linker' });

    // Make sorting a storage room practical before players have quartz for comparators.
    event.remove({ id: 'sophisticatedstorage:controller' });
    event.shaped('sophisticatedstorage:controller', ['CRC', 'IBI', 'CRC'], {
        C: '#forge:ingots/copper',
        R: '#forge:dusts/redstone',
        I: '#forge:ingots/iron',
        B: 'sophisticatedstorage:barrel'
    }).id('sophisticatedstorage:controller');

    event.remove({ id: 'sophisticatedstorage:stack_upgrade_tier_1' });
    event.shaped('sophisticatedstorage:stack_upgrade_tier_1', ['LGL', 'IBI', 'LGL'], {
        L: '#minecraft:logs',
        G: '#forge:ingots/gold',
        I: '#forge:ingots/iron',
        B: 'sophisticatedstorage:upgrade_base'
    }).id('sophisticatedstorage:stack_upgrade_tier_1');
});
