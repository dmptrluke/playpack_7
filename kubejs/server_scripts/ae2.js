ServerEvents.tags('item', event => {
    // The Multiservo Press consumes its second input unless it is a die.
    event.add('thermal:crafting/dies', '#ae2:inscriber_presses');
});

ServerEvents.recipes(event => {
    // Keep grinding separate from printing. Thermal already makes tagged Ender Pearl Dust.
    function pulverize(input, dust) {
        event.custom({
            type: 'thermal:pulverizer',
            ingredient: input,
            result: [{ item: 'ae2:' + dust }]
        }).id('playpack:pulverizer/' + dust);
    }

    pulverize({ tag: 'forge:gems/certus_quartz' }, 'certus_quartz_dust');
    pulverize({ item: 'ae2:fluix_crystal' }, 'fluix_dust');
    pulverize({ item: 'ae2:sky_stone_block' }, 'sky_dust');
    event.custom({
        type: 'mekanism:crushing',
        input: { ingredient: { tag: 'forge:ender_pearls' } },
        output: { item: 'ae2:ender_dust' }
    }).id('playpack:crushing/ender_dust');

    // Create Applied Kinetics owns the original AE2 recipe IDs. Keep its sequences
    // alongside the powered alternatives and reward the belt setup with extra silicon.
    event.forEachRecipe({ id: 'ae2:inscriber/silicon_print' }, recipe => {
        recipe.merge({ results: [{ item: 'ae2:printed_silicon', count: 2 }] });
    });

    function inscribe(id, input, die, result) {
        event.custom({
            type: 'ae2:inscriber',
            ingredients: { middle: input, top: die },
            mode: 'inscribe',
            result: result
        }).id('playpack:inscriber/' + id);
    }

    function press(id, input, second, result, energy) {
        event.custom({
            type: 'thermal:press',
            ingredients: [input, second],
            result: [result],
            energy: energy
        }).id('playpack:press/' + id);
    }

    function printing(part, material) {
        const die = { item: 'ae2:' + part + '_press' };
        const printed = { item: 'ae2:printed_' + part };
        inscribe(part + '_print', material, die, printed);
        press(part + '_print', material, die, printed, 1600);
        inscribe(part + '_press', { item: 'minecraft:iron_block' }, die, die);
        press(part + '_press', { tag: 'forge:ingots/iron', count: 4 }, die, die, 4800);
    }

    printing('silicon', { tag: 'forge:silicon' });
    printing('logic_processor', { tag: 'forge:ingots/gold' });
    printing('calculation_processor', { item: 'ae2:certus_quartz_crystal' });
    printing('engineering_processor', { tag: 'forge:gems/diamond' });

    // Both electrical routes join the prints before soldering with redstone.
    // Sharing the intermediate lets players mix machines between steps.
    ['logic', 'calculation', 'engineering'].forEach(kind => {
        const processor = kind + '_processor';
        const silicon = { item: 'ae2:printed_silicon' };
        const circuit = { item: 'ae2:printed_' + processor };
        const unfinished = { item: 'kubejs:unfinished_' + processor };
        const finished = { item: 'ae2:' + processor };

        press('unfinished_' + processor, silicon, circuit, unfinished, 3200);
        event.custom({
            type: 'mekanism:combining',
            mainInput: { ingredient: silicon },
            extraInput: { ingredient: circuit },
            output: unfinished
        }).id('playpack:combining/unfinished_' + processor);

        event.custom({
            type: 'thermal:smelter',
            ingredients: [unfinished, { tag: 'forge:dusts/redstone' }],
            result: [finished],
            energy: 3200
        }).id('playpack:smelter/' + processor);
        event.custom({
            type: 'mekanism:metallurgic_infusing',
            itemInput: { ingredient: unfinished },
            chemicalInput: { tag: 'mekanism:redstone', amount: 10 },
            output: finished
        }).id('playpack:infusing/' + processor);
    });
});
