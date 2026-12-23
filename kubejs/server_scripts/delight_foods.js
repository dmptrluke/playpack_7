ServerEvents.tags('item', event => {
    // Whole dishes served as blocks don't report themselves as edible.
    const dishes = {
        abnormals_delight: [],
        brewinandchewin: [
            'fiery_fondue_pot', 'flaxen_cheese_wheel', 'pizza', 'quiche', 'scarlet_cheese_wheel'
        ],
        culturaldelights: ['eggplant_parmesan_block', 'exotic_roll_medley'],
        ends_delight: [
            'chorus_fruit_pie', 'dragon_leg_with_sauce_block', 'dragon_meat_stew_block',
            'grilled_shulker_block', 'steamed_dragon_egg_block'
        ],
        farmersdelight: [
            'apple_pie', 'chocolate_pie', 'gleaming_salad_block', 'honey_glazed_ham_block',
            'rice_roll_medley_block', 'roast_chicken_block', 'shepherds_pie_block',
            'stuffed_pumpkin_block', 'sweet_berry_cheesecake'
        ],
        mynethersdelight: [
            'bread_loaf', 'cold_striderloaf', 'ghasta_with_cream', 'magma_cake_block',
            'roast_stuffed_hoglin', 'striderloaf'
        ],
        oceansdelight: ['guardian_soup'],
        rusticdelight: [
            'bell_pepper_medley', 'dark_bell_pepper_medley', 'pale_bell_pepper_medley',
            'cherry_blossom_cheesecake', 'coffee_cheesecake', 'syrup_cheesecake',
            'cherry_blossom_pancakes', 'chocolate_pancakes', 'coffee_pancakes',
            'honey_pancakes', 'pancakes', 'pumpkin_pancakes', 'vegetable_pancakes',
            'rice_roll_royale'
        ],
        veggiesdelight: [
            'beetroot_brownie_tray', 'carrot_cake', 'lasagna_pan', 'stuffed_bellpeppers_block',
            'sweet_potato_pie', 'vegan_pizza', 'zucchini_quiche'
        ],
        windswept_delights: []
    };

    Object.keys(dishes).forEach(mod => {
        const foods = dishes[mod].map(name => mod + ':' + name);
        Ingredient.of('@' + mod).getItemIds().forEach(id => {
            const stack = Item.of(id);
            if (stack.edible || String(stack.useAnimation) === 'DRINK') foods.push(id);
        });
        event.add('playpack:foods/' + mod, foods);
    });
});
