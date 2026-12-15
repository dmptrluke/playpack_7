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

// Woodworks 3.0.2 already provides the oak recipe under a different ID.
ServerEvents.recipes(event => {
    event.remove({ id: 'woodworks:oak_leaves_from_oak_leaf_pile' });
});
