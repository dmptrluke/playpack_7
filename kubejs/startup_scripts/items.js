StartupEvents.registry('item', event => {
    event.create('darkutils:infused_plate')
        .modelJson({
            parent: 'darkutils:block/trap_base',
            textures: {
                particle: 'darkutils:block/infused_plate',
                design: 'darkutils:block/infused_plate',
                pad: 'darkutils:block/dark_stone'
            }
        })
        .glow(true);
});

ItemEvents.modification(event => {
    event.modify(/^starcatcher:.*_rod$/, item => {
        item.rarity = 'common';
    });
});

StartupEvents.modifyCreativeTab('minecraft:spawn_eggs', event => {
    event.remove('guardvillagers:illusioner_spawn_egg');
});
