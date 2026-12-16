ServerEvents.recipes(event => {
    event.replaceInput(
        [{ type: 'minecraft:crafting_shaped' }, { type: 'minecraft:crafting_shapeless' }],
        ['crittersandcompanions:pearl', 'starcatcher:pearl'],
        '#forge:pearls'
    );
});

ServerEvents.highPriorityData(event => {
    // Starcatcher's rod serializer uses "ingredients" for the smithing addition.
    event.addJson('starcatcher:recipes/pearl_tackle', {
        type: 'starcatcher:starcatcher_rod_smithing_recipe',
        template: { item: 'starcatcher:pearl_smithing_template' },
        base: { tag: 'starcatcher:rods' },
        ingredients: { tag: 'forge:pearls' },
        result: { item: 'starcatcher:missingno' },
        keep_stack: true,
        apply_skin: true,
        add_text: false
    });

    // Match the River Clam's bone meal yield.
    event.addJson('starcatcher:recipes/bone_meal_from_clam', {
        type: 'minecraft:crafting_shapeless',
        category: 'misc',
        ingredients: [{ item: 'starcatcher:clam' }],
        result: { item: 'minecraft:bone_meal', count: 3 }
    });
});
