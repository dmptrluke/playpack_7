ServerEvents.recipes(event => {
    event.remove({ output: 'movingelevators:display_block' })
    event.shaped('movingelevators:display_block', [
        'CAC',
        'BCB',
        'CAC'
    ], {
        A: 'thermal:rf_coil',
        B: 'supplementaries:crystal_display',
        C: '#forge:ingots/silver'
    }
    )

    event.remove({ output: 'movingelevators:button_block' })
    event.shaped('movingelevators:button_block', [
        'BAB',
        'BCB',
        'BDB'
    ], {
        A: 'thermal:rf_coil',
        B: '#forge:ingots/silver',
        C: '#forge:dusts/ender_pearl',
        D: 'create:transmitter'
    }
    )

    event.remove({ output: 'movingelevators:elevator_block' })
    event.shaped('movingelevators:elevator_block', [
        'BAB',
        'CDC',
        'BAB'
    ], {
        A: 'thermal:rf_coil',
        B: '#forge:ingots/silver',
        C: 'minecraft:sticky_piston',
        D: 'minecraft:observer'
    }
    )
}
)
