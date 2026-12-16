ServerEvents.highPriorityData(event => {
    const rawFish = [];

    // Yield follows the species' mean weight, including for golden and record catches.
    function fillet(slice, count, species) {
        const group = 'filleting/' + slice + '_' + count;
        const tag = 'playpack:' + group;
        const mod = slice === 'perch' || slice === 'pike' ? 'abnormals_delight' : 'farmersdelight';

        rawFish.push('#' + tag);
        event.addJson('playpack:tags/items/' + group, {
            replace: false,
            values: species.map(name => 'starcatcher:' + name)
        });
        event.addJson('playpack:recipes/' + group, {
            type: 'farmersdelight:cutting',
            ingredients: [{ tag: tag }],
            tool: [
                { type: 'farmersdelight:tool_action', action: 'knife_dig' },
                { tag: 'forge:tools/knives' }
            ],
            result: [
                { item: mod + ':' + slice + '_slice', count: count },
                { item: 'minecraft:bone_meal' }
            ]
        });
    }

    fillet('cod', 1, ['driftfin', 'pinfish', 'deepjaw_herring']);
    fillet('perch', 1, ['silverveil_perch']);
    fillet('cod', 2, [
        'drifting_bream', 'sea_bass', 'downfall_bream', 'agave_bream',
        'petal_bass', 'blue_herring', 'sandtail'
    ]);
    fillet('salmon', 2, ['frostgill_chub', 'frostjaw_trout', 'mistback_chub', 'garnet_mackerel']);
    fillet('cod', 3, [
        'dusktail_snapper', 'lily_snapper', 'ripple_catfish', 'pale_carp', 'sun_seeking_carp'
    ]);
    fillet('pike', 3, ['silverfin_pike', 'wintery_pike']);
    fillet('cod', 4, ['bigeye_tuna', 'redscaled_tuna', 'sunny_sturgeon']);

    event.addJson('forge:tags/items/raw_fishes', { replace: false, values: rawFish });
});
