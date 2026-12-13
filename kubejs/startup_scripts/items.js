StartupEvents.registry('item', event => {
    event.create('playpack:infused_plate')
        .modelJson({
            parent: 'darkutils:block/trap_base',
            textures: {
                particle: 'playpack:block/infused_plate',
                design: 'playpack:block/infused_plate',
                pad: 'darkutils:block/dark_stone'
            }
        })
        .glow(true);
});
