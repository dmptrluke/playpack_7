ServerEvents.recipes(event => {
    // Infinity Buttons and Woodworks make several buttons from one plank.
    event.forEachRecipe({ id: /^farmersdelight:salvaging\/.+_furniture$/ }, recipe => {
        const furniture = JsonIO.toObject(recipe.json).ingredients[0];
        recipe.merge({ ingredients: [furniture.filter(entry => !entry.item.endsWith('_button'))] });
    });

    // Create's Mechanical Saw makes each of these from a single plank.
    event.forEachRecipe({ id: /^mekanism:sawing\/(door|trapdoor|fence_gate)\// }, recipe => {
        recipe.json.getAsJsonObject('mainOutput').remove('count');
        recipe.json.remove('secondaryOutput');
        recipe.json.remove('secondaryChance');
        recipe.save();
    });

    // The gold bars in a Scorched Casting Table cost three nuggets.
    event.forEachRecipe({ id: 'tconstruct:smeltery/melting/scorched/casting_table' }, recipe => {
        recipe.merge({ byproducts: [{ tag: 'forge:molten_gold', amount: 30 }] });
    });

    // Thermal unpacks one packed ice into nine ice.
    event.remove({ id: 'create:splashing/ice' });
});
