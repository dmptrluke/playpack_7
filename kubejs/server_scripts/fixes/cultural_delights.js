ServerEvents.highPriorityData(event => {
    // Match wild cucumbers and eggplants by guaranteeing seeds unless sheared.
    const shears = { condition: 'minecraft:match_tool', predicate: { tag: 'forge:shears' } };
    event.addJson('culturaldelights:loot_tables/blocks/wild_corn', {
        type: 'minecraft:block',
        pools: [
            {
                rolls: 1,
                entries: [{
                    type: 'minecraft:alternatives',
                    children: [
                        { type: 'minecraft:item', name: 'culturaldelights:wild_corn', conditions: [shears] },
                        {
                            type: 'minecraft:item', name: 'culturaldelights:corn_kernels',
                            functions: [
                                {
                                    function: 'minecraft:apply_bonus', enchantment: 'minecraft:fortune',
                                    formula: 'minecraft:uniform_bonus_count', parameters: { bonusMultiplier: 2 }
                                },
                                { function: 'minecraft:explosion_decay' }
                            ]
                        }
                    ]
                }]
            },
            {
                rolls: 1,
                conditions: [
                    { condition: 'minecraft:inverted', term: shears },
                    { condition: 'minecraft:random_chance', chance: 0.5 }
                ],
                entries: [{ type: 'minecraft:item', name: 'minecraft:wheat_seeds' }]
            }
        ]
    });

    // Slice & Dice treats Mechanical Harvesters as knives. Straw is an extra drop.
    const corn = 'culturaldelights:corn_upper';
    const ripe = { condition: 'minecraft:block_state_property', block: corn, properties: { age: '3' } };
    event.addJson('culturaldelights:loot_tables/blocks/corn_upper', {
        type: 'minecraft:block',
        pools: [
            {
                rolls: 1, conditions: [ripe],
                entries: [{ type: 'minecraft:item', name: 'culturaldelights:corn_cob' }]
            },
            {
                rolls: 1, conditions: [ripe, {
                    condition: 'minecraft:match_tool', predicate: { tag: 'farmersdelight:tools/knives' }
                }],
                entries: [{ type: 'minecraft:item', name: 'farmersdelight:straw' }]
            }
        ],
        functions: [{ function: 'minecraft:explosion_decay' }]
    });

    // Cultural Delights 0.16.7 uses the obsolete "alternative" condition on both leaf types.
    const collectLeaves = {
        condition: 'minecraft:any_of',
        terms: [
            { condition: 'minecraft:match_tool', predicate: { items: ['minecraft:shears'] } },
            {
                condition: 'minecraft:match_tool',
                predicate: { enchantments: [{ enchantment: 'minecraft:silk_touch', levels: { min: 1 } }] }
            }
        ]
    };
    const breakLeaves = { condition: 'minecraft:inverted', term: collectLeaves };
    const survives = { condition: 'minecraft:survives_explosion' };
    const fortune = chances => ({ condition: 'minecraft:table_bonus', enchantment: 'minecraft:fortune', chances: chances });

    // Preserve the mod's Fortune chances and return the matching leaf type with shears or Silk Touch.
    for (let leaf of ['avocado_leaves', 'fruiting_avocado_leaves']) {
        event.addJson('culturaldelights:loot_tables/blocks/' + leaf, {
            type: 'minecraft:block',
            pools: [
                {
                    rolls: 1,
                    entries: [{
                        type: 'minecraft:alternatives',
                        children: [
                            { type: 'minecraft:item', name: 'culturaldelights:' + leaf, conditions: [collectLeaves] },
                            {
                                type: 'minecraft:item', name: 'culturaldelights:avocado_sapling',
                                conditions: [survives, fortune([0.05, 0.0625, 0.083333336, 0.1])]
                            }
                        ]
                    }]
                },
                {
                    rolls: 1,
                    conditions: [breakLeaves],
                    entries: [{
                        type: 'minecraft:item', name: 'minecraft:stick',
                        conditions: [fortune([0.02, 0.022222223, 0.025, 0.033333335, 0.1])],
                        functions: [
                            { function: 'minecraft:set_count', count: { type: 'minecraft:uniform', min: 1, max: 2 } },
                            { function: 'minecraft:explosion_decay' }
                        ]
                    }]
                },
                {
                    rolls: 1,
                    conditions: [breakLeaves],
                    entries: [{
                        type: 'minecraft:item', name: 'culturaldelights:avocado',
                        conditions: [survives, fortune([0.005, 0.0055555557, 0.00625, 0.008333334, 0.025])]
                    }]
                }
            ]
        });
    }

    // The original table uses the old exotic_roll_medley_block ID for both block and item.
    const meal = 'culturaldelights:exotic_roll_medley';
    const full = { condition: 'minecraft:block_state_property', block: meal, properties: { servings: '8' } };
    event.addJson('culturaldelights:loot_tables/blocks/exotic_roll_medley', {
        type: 'minecraft:block',
        pools: [
            {
                name: 'pool1', rolls: 1, conditions: [full],
                entries: [{ type: 'minecraft:item', name: meal }]
            },
            {
                name: 'pool2', rolls: 1, conditions: [{ condition: 'minecraft:inverted', term: full }],
                entries: [{ type: 'minecraft:item', name: 'minecraft:bowl' }]
            }
        ]
    });
});
