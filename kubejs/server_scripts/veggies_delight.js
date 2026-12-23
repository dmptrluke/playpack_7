ServerEvents.tags('item', event => {
    // Both mods use different spellings for bell pepper tags.
    const peppers = ['veggiesdelight:bellpepper'];
    const roasted = ['veggiesdelight:smoked_bellpepper'];
    for (const color of ['black', 'blue', 'green', 'orange', 'pink', 'purple', 'red', 'white', 'yellow']) {
        peppers.push('rusticdelight:bell_pepper_' + color);
        roasted.push('rusticdelight:roasted_bell_pepper_' + color);
    }
    event.add('playpack:roasted_bell_peppers', roasted);
    for (const tag of ['forge:crops/bellpepper', 'forge:crops/bell_pepper',
                       'forge:vegetables/bellpepper', 'forge:vegetables/bell_pepper']) {
        event.add(tag, peppers);
    }
});

ServerEvents.recipes(event => {
    // Keep each smoker output distinct. Wraps also accept zucchini or mushrooms.
    const smoked = 'veggiesdelight:smoked_bellpepper';
    const roasted = '#playpack:roasted_bell_peppers';
    event.replaceInput({ id: /^veggiesdelight:.*(chicken_fajitas_wrap|beef_burrito|chicken_taco)$/ },
        smoked, roasted);
    event.replaceInput({ id: /^veggiesdelight:.*vegetable_wrap$/ },
        smoked, Ingredient.of([roasted, 'veggiesdelight:roasted_zucchini', '#forge:mushrooms']));

    event.custom({
        type: 'farmersdelight:cooking',
        container: { item: 'minecraft:bowl' },
        cookingtime: 200,
        experience: 1.0,
        ingredients: [
            { tag: 'forge:crops/bellpepper' },
            { tag: 'forge:crops/bellpepper' },
            { tag: 'forge:crops/bellpepper' },
            { tag: 'forge:crops/tomato' },
            [
                { tag: 'forge:raw_beef' },
                { tag: 'forge:raw_chicken' },
                { tag: 'forge:raw_mutton' }
            ]
        ],
        recipe_book_tab: 'meals',
        result: { item: 'veggiesdelight:stuffed_bellpeppers_block' }
    }).id('veggiesdelight:cooking/stuffed_bellpeppers');

    // Create 6.0.8 reads processingTime; Veggies Delight targets the newer spelling.
    event.forEachRecipe({ mod: 'veggiesdelight', type: 'create:milling' }, recipe => {
        const duration = recipe.json.get('processing_time');
        if (duration !== null) {
            recipe.json.add('processingTime', duration);
            recipe.json.remove('processing_time');
            recipe.save();
        }
    });
});
