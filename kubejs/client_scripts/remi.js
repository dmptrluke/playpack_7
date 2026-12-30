// REMI reads one resource per group. Keep distinct tools, parts and tank capacities visible.
ClientEvents.highPriorityAssets(event => {
    function variants(mod, type, items) {
        items.forEach(item => {
            event.add('playpack:stack_groups/' + item, {
                name: { translate: type + '.' + mod + '.' + item },
                contents: ['item:' + mod + ':' + item]
            });
        });
    }

    variants('ae2', 'item', ['facade']);
    variants('irons_spellbooks', 'item', ['scroll']);
    variants('mekanism', 'block', ['creative_fluid_tank', 'creative_chemical_tank']);
    variants('quark', 'item', ['seed_pouch', 'ancient_tome']);
    variants('starcatcher', 'item', ['message_in_a_bottle']);
    variants('supplementaries', 'item', ['bunting', 'bamboo_spikes_tipped']);
    variants('tconstruct', 'block', [
        'seared_fuel_tank', 'seared_fuel_gauge', 'seared_ingot_tank', 'seared_ingot_gauge', 'seared_lantern',
        'scorched_fuel_tank', 'scorched_fuel_gauge', 'scorched_ingot_tank', 'scorched_ingot_gauge', 'scorched_lantern',
        'crafting_station', 'part_builder', 'tinker_station', 'tinkers_anvil', 'scorched_anvil', 'modifier_worktable',
        'smeltery_controller', 'seared_drain', 'seared_duct', 'seared_chute',
        'foundry_controller', 'scorched_drain', 'scorched_duct', 'scorched_chute'
    ]);
    variants('tconstruct', 'item', [
        'copper_can',
        'repair_kit', 'pick_head', 'small_axe_head', 'small_blade', 'adze_head', 'hammer_head',
        'broad_axe_head', 'broad_blade', 'large_plate', 'tool_handle', 'tool_binding', 'tough_handle',
        'tough_binding', 'bow_limb', 'bow_grip', 'bowstring', 'arrow_head', 'arrow_shaft', 'fletching',
        'helmet_plating', 'chestplate_plating', 'leggings_plating', 'boots_plating', 'maille',
        'shield_core', 'ribcage', 'shell', 'laces',
        'pickaxe', 'pickadze', 'mattock', 'hand_axe', 'kama', 'dagger', 'sword', 'sledge_hammer',
        'vein_hammer', 'excavator', 'broad_axe', 'scythe', 'cleaver', 'crossbow', 'longbow', 'javelin',
        'arrow', 'shuriken', 'throwing_axe', 'melting_pan', 'war_pick', 'battlesign', 'swasher',
        'travelers_helmet', 'travelers_chestplate', 'travelers_leggings', 'travelers_boots', 'travelers_shield',
        'plate_helmet', 'plate_chestplate', 'plate_leggings', 'plate_boots', 'plate_shield',
        'slime_helmet', 'slimy_chestplate', 'slime_leggings', 'slime_boots', 'slime_wings'
    ]);
    variants('constructs_casting', 'item', [
        'spellbook_plating', 'faceted_gem', 'spellbook_cover', 'wand_rod', 'pages',
        'travellers_spellbook', 'plated_spellbook', 'wand', 'battlestaff', 'flamberge'
    ]);

    // Match item IDs only. Fluids and buckets can share the same registry path.
    function group(id, pattern) {
        event.add('playpack:stack_groups/' + id, { regex: 'item:' + pattern });
    }

    group('potion_buckets', 'tconstruct:potion_bucket');
    group('molten_buckets', '(tconstruct|constructs_casting):molten_.+_bucket');
    group('essence_buckets', 'constructs_casting:.+_essence_bucket');
    group('chemical_buckets', '(mekanism|mekanismgenerators):.+_bucket');
    group('thermal_buckets', 'thermal:.+_bucket');

    // Include Every Compat woods alongside their original furniture and storage blocks.
    const furniture = '(valhelsia_furniture:|everycomp:vf/[^/]+/)';
    group('chairs', furniture + '(?!.*upholstered_).+_chair');
    group('upholstered_chairs', furniture + '.+_upholstered_.+_chair');
    group('stools', furniture + '(?!.*upholstered_).+_stool');
    group('upholstered_stools', furniture + '.+_upholstered_.+_stool');
    group('tables', furniture + '.+_table');
    group('desks', furniture + '.+_desk');
    group('desk_drawers', furniture + '.+_desk_drawer');
    group('curtains', 'valhelsia_furniture:.+_curtain');
    group('lamps', 'valhelsia_furniture:.+_lamp');
    group('cabinets', '(farmersdelight:|abnormals_delight:|windswept_delights:|mynethersdelight:|everycomp:fd/).+_cabinet');

    const bridges = '(mcwbridges:|everycomp:mcb/[^/]+/)';
    group('log_bridges', bridges + '.+_log_bridge_middle');
    group('rope_bridges', bridges + 'rope_.+_bridge');
    group('rail_bridges', bridges + '.+_rail_bridge');
    group('bridge_piers', bridges + '.+_bridge_pier');
    group('log_bridge_stairs', bridges + '.+_log_bridge_stair');
    group('rope_bridge_stairs', bridges + '.+_rope_bridge_stair');

    // Collapse wood finishes while keeping each tier and compartment count visible.
    ['', 'copper_', 'iron_', 'gold_', 'diamond_', 'netherite_'].forEach(tier => {
        const blocks = ['chest', 'barrel', 'shulker_box'].map(block => tier + block);
        [1, 2, 3, 4].forEach(count => blocks.push('limited_' + tier + 'barrel_' + count));
        blocks.forEach(block => group('sophisticated_' + block, 'sophisticatedstorage:' + block));
    });

    const drawers = '(storagedrawers:(?!compacting_)|everycomp:sd/).+_';
    group('drawer_trim', drawers + 'trim');
    ['full', 'half'].forEach(depth => {
        [1, 2, 4].forEach(count => {
            const shape = depth + '_drawers_' + count;
            group(shape, drawers + shape);
        });
    });

    group('tackle_boxes', 'starcatcher:tackle_box(_.+)?');
    group('tackle_box_boats', 'starcatcher:.+_tackle_box_boat');
    group('fish_plaques', 'starcatcher:.+_fish_plaque');
    group('fisherman_hats', 'starcatcher:fisherman_hat_.+');
    group('boats', '[a-z_]+:(?!large_|wide_)(?!.*_(chest|furnace|tackle_box)_)[a-z_]+_(boat|raft)');
    group('chest_boats', '[a-z_]+:.+_chest_(boat|raft)');
    group('furnace_boats', '[a-z_]+:.+_furnace_(boat|raft)');
    group('large_boats', '[a-z_]+:([^:]+/)?(large_.+_boat|wide_.+_raft)');

    function tagGroup(id, tag, priority) {
        event.add('playpack:stack_groups/' + id, { type: 'remi:tag', tag: tag, priority: priority || 0 });
    }

    tagGroup('bank_cards', 'numismatics:cards');
    tagGroup('authorized_cards', 'numismatics:authorized_cards');
    tagGroup('id_cards', 'numismatics:id_cards');
    tagGroup('flags', 'supplementaries:flags');
    tagGroup('fishing_rod_templates', 'starcatcher:templates');
    tagGroup('wooden_buttons', 'minecraft:wooden_buttons');
    tagGroup('wooden_pressure_plates', 'minecraft:wooden_pressure_plates');

    // Group railway finishes by shape so each style stays searchable alongside the working parts.
    const palettes = [
        'riveted', 'flat_riveted', 'slashed', 'flat_slashed', 'plated', 'pillar', 'vent', 'flywheel',
        'boiler', 'smokebox', 'end_ladder', 'rung_ladder', 'trapdoor', 'hinged_door', 'sliding_door',
        'folding_door', 'round_pane_window', 'single_pane_window', 'two_pane_window', 'four_pane_window',
        'hazard_stripes_chevron_black', 'hazard_stripes_chevron_white',
        'hazard_stripes_diagonal_black', 'hazard_stripes_diagonal_white'
    ];
    ['brass', 'copper', 'iron'].forEach(metal => {
        ['boiler', 'smokebox', 'slashed'].forEach(shape => palettes.push(metal + '_wrapped_' + shape));
    });
    // Prefer each Locometal door style over the general Doors and Trapdoors groups.
    palettes.forEach(shape => tagGroup('locometal_' + shape, 'railways:palettes/dye_groups/' + shape, 1));

    const railwayFinishes = [
        'coalburner_stack', 'long_stack', 'oilburner_stack', 'streamlined_stack', 'woodburner_stack',
        'wooden_headstocks', 'copycat_headstocks', 'deco_couplers', 'conductor_caps', 'filled_paint_pitchers'
    ];
    railwayFinishes.forEach(tag => tagGroup('railways_' + tag, 'railways:' + tag));

    // Only combine sleeper materials. Tieless, phantom and monorail tracks behave differently.
    const sleepers = '(acacia|bamboo|birch|blackstone|cherry|create_andesite|crimson|dark_oak|ender|' +
        'jungle|mangrove|oak|quark_ancient|quark_azalea|quark_blossom|spruce|stripped_bamboo|warped)';
    ['', 'narrow', 'wide'].forEach(gauge => {
        const name = gauge ? gauge + '_train_tracks' : 'train_tracks';
        const pattern = sleepers + (gauge ? '_' + gauge : '');
        group(name, 'railways:track_' + pattern);
        group('incomplete_' + name, 'railways:track_incomplete_' + pattern);
    });

    group('large_buttons', '(infinitybuttons:|everycomp:ib/).+_large_button');
    group('secret_buttons', '(infinitybuttons:|everycomp:ib/).+_secret_button');
    group('emergency_buttons', 'infinitybuttons:(?!.*safe_).+_emergency_button');
    group('safe_emergency_buttons', 'infinitybuttons:.+_safe_emergency_button');

    const color = '(white|orange|magenta|light_blue|yellow|lime|pink|gray|light_gray|cyan|purple|blue|brown|green|red|black)';
    const blocks = ['concrete', 'concrete_powder', 'glazed_terracotta', 'stained_glass', 'stained_glass_pane', 'shulker_box'];
    blocks.forEach(block => {
        group(block, 'minecraft:' + color + '_' + block);
    });
    group('sharestones', 'waystones:' + color + '_sharestone');
    group('paint_balls', 'ae2:' + color + '_paint_ball');
    group('lumen_paint_balls', 'ae2:' + color + '_lumen_paint_ball');
    group('incomplete_conductor_caps', 'railways:' + color + '_incomplete_conductor_cap');
    group('floor_chairs', 'interiors:' + color + '_floor_chair');
    group('interiors_chairs', 'interiors:' + color + '_chair');
    group('cushions', 'interiors:' + color + '_cushion');
});
