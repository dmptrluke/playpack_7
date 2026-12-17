ServerEvents.recipes(event => {
    // Remove cutting board recycling recipes to fix multiple wood duplication issues.
    event.remove({ type: 'farmersdelight:cutting', output: '#minecraft:planks' });

    // Limit Mekanism recycling to the one plank Create spends on each door, trapdoor or fence gate.
    event.forEachRecipe({ id: /^mekanism:sawing\/(door|trapdoor|fence_gate)\// }, recipe => {
        recipe.json.getAsJsonObject('mainOutput').remove('count');
        recipe.json.remove('secondaryOutput');
        recipe.json.remove('secondaryChance');
        recipe.save();
    });

    // Cap gold recovery at the three nuggets used to make the Scorched Casting Table.
    event.forEachRecipe({ id: 'tconstruct:smeltery/melting/scorched/casting_table' }, recipe => {
        recipe.merge({ byproducts: [{ tag: 'forge:molten_gold', amount: 30 }] });
    });

    // Remove ice washing to stop Create and Thermal turning one ice block into nine.
    event.remove({ id: 'create:splashing/ice' });
});
