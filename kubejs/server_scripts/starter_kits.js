function starterKit(name, giveKit) {
    EmbersQuestingEvents.customReward('playpack:starter/' + name, event => {
        const player = event.player;
        player.give('minecraft:stone_pickaxe');
        player.give(Item.of('minecraft:bread', 12));
        player.give(Item.of('minecraft:torch', 16));
        giveKit(player);
    });
}

starterKit('angler', player => {
    player.give('minecraft:fishing_rod');
    player.give('starcatcher:hook');
    player.give('starcatcher:bobber');
    player.give(Item.of('starcatcher:worm', 12));
    player.give('minecraft:oak_boat');
});

starterKit('naturalist', player => {
    player.give('minecraft:amethyst_shard');
    player.give(Item.of('minecraft:copper_ingot', 2));
    player.give('minecraft:compass');
    player.give('minecraft:leather_boots');
    player.give('travelersbackpack:white_sleeping_bag');
});

starterKit('homesteader', player => {
    player.give('minecraft:iron_hoe');
    player.give(Item.of('farmersdelight:cabbage_seeds', 6));
    player.give(Item.of('farmersdelight:tomato_seeds', 6));
    player.give(Item.of('farmersdelight:onion', 6));
    player.give(Item.of('farmersdelight:rice', 6));
    player.give(Item.of('minecraft:bone_meal', 12));
});

starterKit('millwright', player => {
    player.give(Item.of('minecraft:andesite', 16));
    player.give(Item.of('create:zinc_ingot', 4));
    player.give(Item.of('minecraft:stripped_oak_log', 8));
    player.give(Item.of('minecraft:redstone', 8));
    player.give(Item.of('minecraft:copper_ingot', 4));
});

starterKit('stonemason', player => {
    player.give('quark:trowel');
    player.give('minecraft:stonecutter');
    player.give(Item.of('minecraft:scaffolding', 24));
    player.give(Item.of('minecraft:stone', 32));
    player.give(Item.of('minecraft:andesite', 16));
    player.give(Item.of('minecraft:mossy_cobblestone', 16));
});

starterKit('apprentice', player => {
    // Use SNBT to keep the integer tags identical to a scroll made by Iron's Spells.
    player.give(Item.of('irons_spellbooks:scroll', `{
        "irons_spellbooks:spell_container": {
            maxSpells: 1,
            spellWheel: false,
            mustEquip: false,
            data: [{ id: "irons_spellbooks:summon_horse", index: 0, level: 1, locked: true }]
        }
    }`));
    player.give(Item.of('minecraft:copper_ingot', 2));
    player.give(Item.of('minecraft:paper', 6));
    player.give('minecraft:string');
    player.give(Item.of('minecraft:book', 2));
    player.give(Item.of('minecraft:lapis_lazuli', 8));
});
