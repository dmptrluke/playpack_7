ServerEvents.recipes(event => {
    // Remove cutting board recycling recipes to fix multiple wood duplication issues.
    event.remove({ type: 'farmersdelight:cutting', output: '#minecraft:planks' });

    // Limit Mekanism recycling to the one plank Create spends on each door, trapdoor, fence gate or pressure plate.
    event.forEachRecipe({ id: /^mekanism:sawing\/(door|trapdoor|fence_gate|pressure_plate)\// }, recipe => {
        recipe.json.getAsJsonObject('mainOutput').remove('count');
        recipe.json.remove('secondaryOutput');
        recipe.json.remove('secondaryChance');
        recipe.save();
    });

    // A single dye colours an entire bed. Recovering three coloured wool triples that dye.
    event.forEachRecipe({ id: /^mekanism:sawing\/bed\// }, recipe => {
        recipe.merge({ secondaryOutput: { item: 'minecraft:white_wool', count: 3 } });
    });

    // Haunting converts ordinary torches without consuming soul soil.
    event.forEachRecipe({ id: 'mekanism:sawing/soul_torch' }, recipe => {
        recipe.json.remove('secondaryOutput');
        recipe.json.remove('secondaryChance');
        recipe.save();
    });

    // One glass crafts two tinted blocks. Keep the amethyst and stone recoveries intact.
    for (const stone of ['seared', 'scorched']) {
        event.forEachRecipe({ id: 'tconstruct:smeltery/melting/' + stone + '/glass_tinted' }, recipe => {
            recipe.merge({ byproducts: [
                { fluid: 'tconstruct:molten_glass', amount: 500 },
                { fluid: 'tconstruct:molten_amethyst', amount: 200 }
            ] });
        });
    }

    event.remove({ id: 'thermal:machines/centrifuge/centrifuge_bronze_dust' });
    event.forEachRecipe({ id: 'create:crushing/gilded_blackstone' }, recipe => {
        recipe.merge({ results: [
            { item: 'minecraft:gold_nugget', count: 9 },
            { item: 'create:experience_nugget', chance: 0.75 },
            { item: 'minecraft:blackstone', chance: 0.125 }
        ] });
    });

    // Cap gold recovery at the three nuggets used to make the Scorched Casting Table.
    event.forEachRecipe({ id: 'tconstruct:smeltery/melting/scorched/casting_table' }, recipe => {
        recipe.merge({ byproducts: [{ tag: 'forge:molten_gold', amount: 30 }] });
    });

    // Remove ice washing to stop Create and Thermal turning one ice block into nine.
    event.remove({ id: 'create:splashing/ice' });
});
