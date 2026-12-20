ServerEvents.recipes(event => {
    // The Encapsulator ignores potion NBT. Keep Create's three Spout recipes.
    for (const product of ['glowstone', 'gunpowder', 'redstone']) {
        event.remove({ id: 'thermal:compat/create/bottler_create_' + product });
    }

    // Use the same equal parts as Thermal's native recipe and the Smeltery.
    event.remove({ id: 'thermal:compat/tconstruct/smelter_alloy_tconstruct_rose_gold_ingot' });
    event.forEachRecipe({ id: 'createaddition:compat/tconstruct/rose_gold' }, recipe => {
        recipe.merge({
            ingredients: [{ tag: 'forge:ingots/copper' }, { tag: 'forge:ingots/gold' }],
            results: [{ item: 'thermal:rose_gold_ingot', count: 2 }]
        });
    });

    // Plain diorite already has a guaranteed pulverizing recipe.
    event.forEachRecipe({ id: 'thermal:compat/create/pulverizer_create_diorite_recycle' }, recipe => {
        recipe.merge({ ingredient: {
            type: 'forge:difference',
            base: { tag: 'create:stone_types/diorite' },
            subtracted: { item: 'minecraft:diorite' }
        } });
    });
});
