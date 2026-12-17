// Every Compat 2.9.30 expects this older Woodworks template to generate leaf pile recipes.
ServerEvents.highPriorityData(event => {
    event.addJson('woodworks:recipes/oak_leaves_from_oak_leaf_pile', {
        type: 'forge:conditional',
        recipes: [{
            conditions: [{ type: 'woodworks:config', value: 'leaf_piles' }],
            recipe: {
                type: 'minecraft:crafting_shaped',
                category: 'misc',
                group: 'leaves',
                key: { '#': { item: 'woodworks:oak_leaf_pile' } },
                pattern: ['##', '##'],
                result: { item: 'minecraft:oak_leaves' },
                show_notification: true
            }
        }]
    });
});

ServerEvents.recipes(event => {
    // Woodworks 3.0.2 already provides the oak recipe under a different ID.
    event.remove({ id: 'woodworks:oak_leaves_from_oak_leaf_pile' });

    // Remove direct pine stripping so the cutting board follows the axe's two-step weathering process.
    event.remove({ id: 'everycomp:fd/windswept/cutting/pine_log' });
    event.remove({ id: 'everycomp:fd/windswept/cutting/pine_wood' });

    // Remove duplicate sawmill entries even when Every Compat gives a different yield.
    const originals = new Set();
    const generated = new Map();
    event.forEachRecipe({ type: 'woodworks:sawmill' }, recipe => {
        const key = recipe.json.get('ingredient') + ' -> ' + recipe.json.get('result');
        if (recipe.getId().startsWith('everycomp:')) {
            generated.set(key, recipe);
        } else {
            originals.add(key);
        }
    });
    generated.forEach((recipe, key) => {
        if (originals.has(key)) recipe.remove();
    });

    // Standardise crafting at four buttons per plank across all wood types.
    event.forEachRecipe({ type: 'minecraft:crafting_shapeless', group: 'wooden_button' }, recipe => {
        const result = JsonIO.toObject(recipe.json).result;
        if (Number(result.count) === 4) return;
        recipe.merge({ result: { item: result.item, count: 4 } });
    });

    // Match other sawmill recipes for mangrove and Windswept buttons (six per plank, 24 per log).
    event.forEachRecipe({ id: /^(windswept:sawing\/.+|woodworks:mangrove)_button_from_.+_sawing$/ }, recipe => {
        recipe.merge({ count: recipe.getId().endsWith('_logs_sawing') ? 24 : 6 });
    });
});
