// Mekanism biofuel balance and agricultural compatibility.
// Upstream reference: https://github.com/mekanism/Mekanism/pull/8342
ServerEvents.recipes(function biofuelRecipes(event) {
    // Backport Mekanism 10.7.11.76 (PR #8342) to Forge 1.20.1.
    // Resolve tags on recipe reload. Earlier groups take precedence when tags overlap.
    const assigned = {};
    const recipes = [];

    function add(name, amount, count, sources) {
        const items = [];
        function include(id) {
            id = String(id);
            if (id === 'minecraft:air' || id === 'minecraft:barrier' || assigned[id]) return;
            if (!Item.exists(id)) {
                console.warn('[PlayPack biofuel] Missing item: ' + id);
                return;
            }
            assigned[id] = true;
            items.push(id);
        }
        sources.forEach(source => {
            if (source.startsWith('#')) {
                Ingredient.of(source).getItemIds().forEach(include);
            } else {
                include(source);
            }
        });
        if (items.length === 0) return;
        items.sort();
        const ingredients = items.map(id => ({ item: id }));
        recipes.push({
            id: 'playpack:agriculture/biofuel/' + name,
            json: {
                type: 'mekanism:crushing',
                input: { amount: amount, ingredient: ingredients.length === 1 ? ingredients[0] : ingredients },
                output: { item: 'mekanism:bio_fuel', count: count }
            }
        });
    }

    // Special ratios and bulk recipes; biofuel blocks are not available in 1.20.1.
    add('leaves', 10, 1, [
        '#minecraft:leaves', 'minecraft:oak_leaves', 'minecraft:spruce_leaves',
        'minecraft:birch_leaves', 'minecraft:jungle_leaves', 'minecraft:acacia_leaves',
        'minecraft:dark_oak_leaves', 'minecraft:azalea_leaves', 'minecraft:flowering_azalea_leaves',
        'minecraft:mangrove_leaves', 'minecraft:cherry_leaves'
    ]);
    add('cookies', 4, 3, ['minecraft:cookie']);
    add('moss_carpet', 3, 4, ['minecraft:moss_carpet']);
    add('hay_bale', 1, 18, ['minecraft:hay_block', '#forge:storage_blocks/wheat']);
    add('dried_kelp_block', 1, 9, ['minecraft:dried_kelp_block', '#forge:storage_blocks/dried_kelp']);
    add('nether_wart_block', 1, 8, ['minecraft:nether_wart_block']);
    add('pumpkin_pie', 1, 7, ['minecraft:pumpkin_pie']);
    add('large_crops', 1, 6, [
        'minecraft:melon', 'minecraft:pumpkin', 'minecraft:cake',
        '#forge:crops/melon', '#forge:crops/pumpkin'
    ]);
    add('dense_biomass', 1, 4, [
        'minecraft:bread', 'minecraft:brown_mushroom_block', 'minecraft:red_mushroom_block',
        'minecraft:mushroom_stem', 'minecraft:shroomlight', 'minecraft:warped_wart_block'
    ]);
    add('large_fern', 1, 3, ['minecraft:large_fern']);

    // Explicit edible crops precede the seed tag.
    add('crops', 1, 2, [
        'minecraft:apple', 'minecraft:baked_potato', 'minecraft:carrot', 'minecraft:cactus',
        'minecraft:potato', 'minecraft:poisonous_potato', 'minecraft:wheat', 'minecraft:beetroot',
        'minecraft:nether_wart', 'minecraft:cocoa_beans',
        '#forge:crops/carrot', '#forge:crops/cactus', '#forge:crops/potato',
        '#forge:crops/wheat', '#forge:crops/beetroot', '#forge:crops/nether_wart',
        '#forge:crops/cocoa_beans',
        // PlayPack crop extensions
        'farmersdelight:cabbage', 'farmersdelight:onion', 'farmersdelight:tomato',
        'farmersdelight:rice', 'farmersdelight:rice_panicle',
        'veggiesdelight:bellpepper', 'veggiesdelight:broccoli', 'veggiesdelight:cauliflower',
        'veggiesdelight:garlic', 'veggiesdelight:sweet_potato',
        'veggiesdelight:turnip', 'veggiesdelight:zucchini',
        'culturaldelights:corn_cob', 'culturaldelights:eggplant',
        'culturaldelights:cucumber', 'culturaldelights:avocado', 'culturaldelights:white_eggplant',
        'rusticdelight:bell_pepper_green', 'rusticdelight:bell_pepper_red',
        'rusticdelight:bell_pepper_yellow', 'rusticdelight:bell_pepper_orange',
        'rusticdelight:bell_pepper_blue', 'rusticdelight:bell_pepper_purple',
        'rusticdelight:bell_pepper_pink', 'rusticdelight:bell_pepper_black', 'rusticdelight:cotton_boll',
        'neapolitan:banana', 'neapolitan:adzuki_beans', 'atmospheric:passion_fruit', 'atmospheric:yucca_fruit',
        'windswept:ginger_root', 'windswept:chestnuts'
    ]);
    add('substantial_plants', 1, 2, [
        'minecraft:bamboo', 'minecraft:big_dripleaf', 'minecraft:carved_pumpkin',
        'minecraft:fern', 'minecraft:kelp', 'minecraft:moss_block',
        'minecraft:spore_blossom', 'minecraft:tall_grass',
        'minecraft:lilac', 'minecraft:rose_bush', 'minecraft:peony',
        'minecraft:sunflower', 'minecraft:pitcher_plant', '#minecraft:tall_flowers'
    ]);
    add('berries', 1, 1, [
        'minecraft:sweet_berries', 'minecraft:glow_berries',
        'neapolitan:strawberries', 'neapolitan:white_strawberries', 'environmental:cherries',
        'autumnity:foul_berries', 'windswept:wild_berries',
        '#forge:berries', '#forge:fruits/berries', '#forge:foods/berries'
    ]);
    add('mushrooms', 1, 1, [
        'minecraft:brown_mushroom', 'minecraft:red_mushroom', '#forge:mushrooms'
    ]);
    add('saplings', 1, 1, [
        'minecraft:oak_sapling', 'minecraft:spruce_sapling', 'minecraft:birch_sapling',
        'minecraft:jungle_sapling', 'minecraft:acacia_sapling', 'minecraft:dark_oak_sapling',
        'minecraft:mangrove_propagule', 'minecraft:cherry_sapling', '#minecraft:saplings'
    ]);
    add('seeds', 1, 1, [
        'minecraft:wheat_seeds', 'minecraft:beetroot_seeds', 'minecraft:melon_seeds',
        'minecraft:pumpkin_seeds', 'minecraft:torchflower_seeds', 'minecraft:pitcher_pod',
        'farmersdelight:cabbage_seeds', 'farmersdelight:tomato_seeds',
        'culturaldelights:corn_kernels', 'culturaldelights:cucumber_seeds',
        'culturaldelights:eggplant_seeds', 'culturaldelights:avocado_pit',
        'rusticdelight:cotton_seeds', 'rusticdelight:bell_pepper_seeds',
        'neapolitan:strawberry_pips', 'neapolitan:mint_sprout', '#forge:seeds'
    ]);
    add('flowers', 1, 1, [
        'minecraft:dandelion', 'minecraft:poppy', 'minecraft:blue_orchid', 'minecraft:allium',
        'minecraft:azure_bluet', 'minecraft:red_tulip', 'minecraft:orange_tulip',
        'minecraft:white_tulip', 'minecraft:pink_tulip', 'minecraft:oxeye_daisy',
        'minecraft:cornflower', 'minecraft:lily_of_the_valley', 'minecraft:wither_rose',
        'minecraft:torchflower', 'minecraft:pink_petals', '#minecraft:small_flowers'
    ]);
    add('light_biomass', 1, 1, [
        'minecraft:crimson_roots', 'minecraft:warped_roots', 'minecraft:crimson_fungus',
        'minecraft:warped_fungus', 'minecraft:dried_kelp', 'minecraft:glow_lichen',
        'minecraft:hanging_roots', 'minecraft:lily_pad', 'minecraft:mangrove_roots',
        'minecraft:melon_slice', 'minecraft:nether_sprouts', 'minecraft:rotten_flesh',
        'minecraft:sea_pickle', 'minecraft:seagrass', 'minecraft:grass',
        'minecraft:small_dripleaf', 'minecraft:sugar_cane', 'minecraft:vine',
        'minecraft:twisting_vines', 'minecraft:weeping_vines', '#forge:crops/sugar_cane',
        // PlayPack agricultural by-products and small plant materials
        'farmersdelight:straw', 'farmersdelight:tree_bark', 'farmersdelight:cabbage_leaf',
        'farmersdelight:rotten_tomato', 'rusticdelight:coffee_beans',
        'neapolitan:mint_leaves', 'neapolitan:vanilla_pods', 'neapolitan:dried_vanilla_pods',
        'atmospheric:aloe_leaves'
    ]);

    // Remove stock recipes by ID even if KubeJS cannot discover their outputs
    // without the Mekanism addon. Also catch any recognized third-party biofuel recipes.
    event.remove([
        { id: /^mekanism:crushing\/biofuel\/.*$/ },
        { type: 'mekanism:crushing', output: 'mekanism:bio_fuel' }
    ]);
    recipes.forEach(recipe => event.custom(recipe.json).id(recipe.id));
});
