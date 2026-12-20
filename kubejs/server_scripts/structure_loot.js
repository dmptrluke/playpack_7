ServerEvents.highPriorityData(event => {
    // CTOV reuses vanilla village tables, but its villages have roughly ten times as many loot containers.
    const styles = [
        'beach', 'christmas', 'desert', 'desert_oasis', 'dark_forest', 'jungle', 'jungle_tree',
        'mesa', 'mesa_fortified', 'mountain', 'mountain_alpine', 'mushroom', 'plains',
        'plains_fortified', 'savanna', 'savanna_na', 'snowy_igloo', 'swamp', 'swamp_fortified',
        'taiga', 'taiga_fortified'
    ];
    const villages = [];
    for (const size of ['small', 'medium', 'large']) {
        for (const style of styles) {
            villages.push({
                condition: 'minecraft:location_check',
                predicate: { structure: 'ctov:' + size + '/village_' + style }
            });
        }
    }

    const table = id => ({ condition: 'forge:loot_table_id', loot_table_id: id });
    const anyOf = terms => ({ condition: 'minecraft:any_of', terms: terms });
    const allOf = terms => ({ condition: 'minecraft:all_of', terms: terms });
    const noneOf = terms => ({ condition: 'minecraft:inverted', term: anyOf(terms) });
    const chance = value => ({ condition: 'minecraft:random_chance', chance: value });

    // Check table IDs before these structure conditions so unrelated drops skip the location lookup.
    function limitCtov(rate) {
        return anyOf([noneOf(villages), chance(rate)]);
    }

    const villageTables = [];
    function addVillageTables(namespace, names) {
        for (const name of names) {
            villageTables.push(table(namespace + ':chests/village/village_' + name));
        }
    }
    addVillageTables('minecraft', [
        'armorer', 'butcher', 'cartographer', 'desert_house', 'fisher', 'fletcher', 'mason',
        'plains_house', 'savanna_house', 'shepherd', 'snowy_house', 'taiga_house', 'tannery',
        'temple', 'toolsmith', 'weaponsmith'
    ]);
    addVillageTables('ctov', [
        'badlands_house', 'bakery', 'beach_house', 'dark_forest_house', 'farm', 'forager',
        'jungle_house', 'library', 'mountain_house', 'mushroom_house', 'smith', 'swamp_house'
    ]);
    addVillageTables('create_structures', ['windmill']);

    const passages = [
        table('minecraft:chests/stronghold_crossing'),
        table('minecraft:chests/stronghold_corridor')
    ];
    const strongholdTables = passages.concat([table('minecraft:chests/stronghold_library')]);
    event.addJson('relics:loot_modifiers/relic_loot', {
        type: 'relics:relic_loot',
        conditions: [
            anyOf([noneOf(villageTables), limitCtov(0.1)]),
            anyOf([noneOf(strongholdTables), chance(0.2)])
        ]
    });

    // Thin out Iron's supplies in repeated rooms. Both stronghold library tables keep their full rolls.
    function supplies(name, terms) {
        event.addJson('irons_spellbooks:loot_modifiers/chest_loot/' + name + '_generic_loot_modifier', {
            type: 'irons_spellbooks:append_loot',
            key: 'irons_spellbooks:chests/additional_generic_loot',
            conditions: [anyOf(terms)]
        });
    }

    const villageSupplies = [
        table('minecraft:chests/village/village_cartographer'),
        table('minecraft:chests/village/village_temple')
    ];

    supplies('vanilla', [
        table('minecraft:chests/buried_treasure'),
        table('minecraft:chests/desert_pyramid'),
        table('minecraft:chests/jungle_temple'),
        table('minecraft:chests/pillager_outpost'),
        table('minecraft:chests/shipwreck_map'),
        table('minecraft:chests/simple_dungeon'),
        allOf([anyOf(passages), chance(0.1)]),
        table('minecraft:chests/underwater_ruin_big'),
        table('minecraft:chests/underwater_ruin_small'),
        table('minecraft:chests/woodland_mansion'),
        allOf([anyOf(villageSupplies), limitCtov(0.25)]),
        table('minecraft:chests/ruined_portal'),
        table('minecraft:chests/abandoned_mineshaft')
    ]);

    supplies('compat', [
        table('betterdungeons:zombie_dungeon/chests/common'),
        table('betterdungeons:skeleton_dungeon/chests/common'),
        table('betterdungeons:spider_dungeon/chests/egg_room'),
        allOf([table('betterstrongholds:chests/common'), chance(0.1)]),
        table('betterstrongholds:chests/grand_library'),
        table('structory:harvest/graveyard'),
        table('structory:harvest/graveyard2'),
        table('structory:harvest/old_manor/common'),
        table('structory:ruin/swamp/loot'),
        table('structory:ruin/taiga/illager_low'),
        table('structory:ruin/taiga/illager_high'),
        table('structory:harvest/manor2/loot'),
        table('idas:chests/wizardtower/wizardtower_library'),
        table('idas:chests/apothecary_abode/apothecary_abode'),
        table('nova_structures:chests/badland_miner_outpost_towers')
    ]);

    // Run after the mods' additions so every generated stack has the same chance of removal.
    // Include specialist chests and the CTOV integration's three redirected village tables.
    const chests = villageTables.concat([
        table('chefsdelight:chests/cooker'),
        table('irons_spellbooks:chests/priest_house'),
        table('ctov:village/desert/'),
        table('ctov:village/desert_fortified/bakery'),
        table('ctov:village/swamp/leatherworker')
    ]);
    event.addJson('forge:loot_modifiers/global_loot_modifiers', {
        replace: false,
        entries: ['playpatches:ctov_chests']
    });
    event.addJson('playpatches:loot_modifiers/ctov_chests', {
        type: 'playpatches:reduce_loot',
        removal_chance: 0.25,
        conditions: [anyOf(chests), anyOf(villages)]
    });
});
