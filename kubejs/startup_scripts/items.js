StartupEvents.registry('item', event => {
    ['Logic', 'Calculation', 'Engineering'].forEach(kind => {
        const processor = kind.toLowerCase() + '_processor';
        event.create('unfinished_' + processor)
            .displayName('Unfinished ' + kind + ' Processor')
            .texture('ae2:item/' + processor);
    });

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
    event.modify(/^windswept(_delights)?:(.*_)?snow_cone$/, item => {
        item.setFoodProperties(food => food.hunger(3).saturation(0.3));
    });

    event.modify(/^starcatcher:.*_rod$/, item => {
        item.rarity = 'common';
    });
});

StartupEvents.modifyCreativeTab('minecraft:spawn_eggs', event => {
    event.remove('guardvillagers:illusioner_spawn_egg');
});

StartupEvents.modifyCreativeTab('mekanism:mekanism', event => {
    event.remove('mekanism:cardboard_box');
    // Anchor Upgrades have no effect with Mekanism chunk loading disabled.
    event.remove('mekanism:upgrade_anchor');
});

for (const tab of ['minecraft:functional_blocks', 'minecraft:tools_and_utilities']) {
    StartupEvents.modifyCreativeTab(tab, event => event.remove('@ironchests'));
}

StartupEvents.modifyCreativeTab('darkutils:creative_tab', event => {
    event.addAfter('darkutils:blank_plate', 'darkutils:infused_plate');
});

if (Platform.isClientEnvironment()) {
    // Starcatcher builds its tab from Fancy Tab Sections and skips Forge's creative tab event.
    ClientEvents.init(() => {
        const FancyTabSections = Java.loadClass('net.mcexpanded.fancytabsections.FancyTabSections');
        const essentials = FancyTabSections.getSection('starcatcher:must_have');
        essentials['add(net.minecraft.world.item.ItemStack)'](Item.of('selling_bin:selling_bin'));
    });
}

StartupEvents.modifyCreativeTab('plushie_buddies:plushie_tab', event => {
    event.add([
        'plushie_buddies:plushie_dark_father',
        'plushie_buddies:plushie_emperor',
        'plushie_buddies:plushie_yoga',
        'plushie_buddies:plushie_chewie',
        'plushie_buddies:plushie_dan_rolo',
        'plushie_buddies:plushie_storm_soldier'
    ]);
});

global.disabledBuilderCards = [
    'rftoolsbuilder:shape_card_quarry',
    'rftoolsbuilder:shape_card_quarry_fortune',
    'rftoolsbuilder:shape_card_quarry_silk',
    'rftoolsbuilder:shape_card_quarry_clear',
    'rftoolsbuilder:shape_card_quarry_clear_fortune',
    'rftoolsbuilder:shape_card_quarry_clear_silk',
    'rftoolsbuilder:shape_card_void'
];

StartupEvents.modifyCreativeTab('rftoolsbase:rftoolsbuilder', event => {
    global.disabledBuilderCards.forEach(card => event.remove(card));
});
