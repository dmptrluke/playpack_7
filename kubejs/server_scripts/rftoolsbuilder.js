ServerEvents.recipes(event => {

    event.remove({ output: 'rftoolsbuilder:builder' })
    event.shaped('rftoolsbuilder:builder', [
        'ACA',
        'BDB',
        'AEA'
    ], {
        A: '#forge:ingots/steel',
        B: 'thermal:rf_coil',
        C: 'thermal:drill_head',
        D: 'thermal:upgrade_augment_3',
        E: 'ironchests:diamond_chest'
    }
    )

    event.remove({ output: 'rftoolsbuilder:shield_block1' })
    event.shaped('rftoolsbuilder:shield_block1', [
        'ACA',
        'DED',
        'ABA'
    ], {
        A: '#forge:ingots/steel',
        B: 'thermal:rf_coil',
        C: 'ae2:charged_certus_quartz_crystal',
        D: '#forge:plates/electrum',
        E: 'thermal:upgrade_augment_1'
    }
    )

    event.remove({ output: 'rftoolsbuilder:shield_block2' })
    event.shaped('rftoolsbuilder:shield_block2', [
        'ACA',
        'DED',
        'ABA'
    ], {
        A: '#forge:ingots/steel',
        B: 'thermal:rf_coil',
        C: 'ae2:fluix_crystal',
        D: '#forge:plates/signalum',
        E: 'rftoolsbuilder:shield_block1'
    }
    )

    event.remove({ output: 'rftoolsbuilder:shield_block3' })
    event.shaped('rftoolsbuilder:shield_block3', [
        'ACA',
        'DED',
        'ABA'
    ], {
        A: '#forge:ingots/steel',
        B: 'thermal:rf_coil',
        C: 'ae2:fluix_crystal',
        D: '#forge:plates/lumium',
        E: 'rftoolsbuilder:shield_block2'
    }
    )

    event.remove({ output: 'rftoolsbuilder:shield_block4' })
    event.shaped('rftoolsbuilder:shield_block4', [
        'ACA',
        'DBD',
        'ACA'
    ], {
        A: '#forge:ingots/steel',
        B: 'rftoolsbuilder:shield_block3',
        C: 'minecraft:nether_star',
        D: '#forge:plates/enderium',
    }
    )
})
