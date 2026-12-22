// requires: sophisticatedstorage

function forEachWoodworksChest(accept) {
    Ingredient.of('#blueprint:wooden_chests').getItemIds().forEach(item => {
        const id = String(item);
        // Closets join vertically, which the vanilla double chest upgrade cannot handle.
        if (!id.endsWith('_chest')) return;
        // Sophisticated Storage only has textures for vanilla woods.
        const match = /^woodworks:(.+)_chest$/.exec(id);
        accept(id, match ? match[1] : 'oak');
    });
}

ServerEvents.loaded(() => {
    const Tier = Java.loadClass('net.p3pp3rf1y.sophisticatedstorage.item.StorageTierUpgradeItem$TierUpgrade');
    const Upgrade = Java.loadClass('net.p3pp3rf1y.sophisticatedstorage.item.StorageTierUpgradeItem$VanillaTierUpgradeDefinition');
    const Chest = Java.loadClass('net.minecraft.world.level.block.ChestBlock');
    const ChestEntity = Java.loadClass('net.minecraft.world.level.block.entity.ChestBlockEntity');
    const WoodType = Java.loadClass('net.minecraft.world.level.block.state.properties.WoodType');
    const isOpen = chest => ChestEntity.getOpenCount(chest.level, chest.blockPos) > 0;
    const upgrades = [
        [Tier.BASIC, 'chest'],
        [Tier.BASIC_TO_COPPER, 'copper_chest'],
        [Tier.BASIC_TO_IRON, 'iron_chest'],
        [Tier.BASIC_TO_GOLD, 'gold_chest'],
        [Tier.BASIC_TO_DIAMOND, 'diamond_chest'],
        [Tier.BASIC_TO_NETHERITE, 'netherite_chest']
    ];

    forEachWoodworksChest((id, wood) => {
        const source = Block.getBlock(id);
        const woodType = WoodType[wood.toUpperCase()];
        upgrades.forEach(([tier, target]) => {
            tier.addTierUpgradeDefinition(source, new Upgrade(
                ChestEntity, isOpen, Block.getBlock('sophisticatedstorage:' + target), woodType,
                Chest.FACING, Chest.WATERLOGGED, Chest.TYPE
            ));
        });
    });
});

ServerEvents.recipes(event => {
    forEachWoodworksChest((id, wood) => {
        event.shapeless(Item.of('sophisticatedstorage:chest', { woodType: wood }), [id, 'minecraft:lever'])
            .id('playpack:storage/chest_from_' + id.replace(':', '/'));
    });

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
