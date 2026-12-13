ServerEvents.recipes(event => {
    event.remove({ output: 'mekanism:pellet_polonium' })
    event.shaped('mekanism:pellet_polonium', [
        'CAC',
        'BDB',
        'CAC'
    ], {
        A: 'mekanism:alloy_atomic',
        B: 'minecraft:diamond',
        C: '#forge:ingots/enderium',
        D: 'minecraft:nether_star'
    }
    )

    event.remove({ output: 'mekanism:pellet_antimatter' })
    event.shaped('mekanism:pellet_antimatter', [
        'BCB',
        'ADA',
        'BCB'
    ], {
        A: 'minecraft:netherite_ingot',
        B: '#forge:ingots/enderium',
        C: 'mekanism:alloy_atomic',
        D: 'mekanism:pellet_polonium'
    }
    )

}
)
