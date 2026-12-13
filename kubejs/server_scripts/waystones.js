ServerEvents.recipes(event => {
    event.remove({ output: 'waystones:warp_stone' })
    event.shaped('waystones:warp_stone', [
        'CAC',
        'ABA',
        'CAC'
    ], {
        A: 'rftoolsbase:infused_enderpearl',
        B: 'minecraft:emerald',
        C: 'ae2:fluix_crystal'
    }
    )

    event.remove({ output: 'waystones:warp_scroll' })
    event.shaped('waystones:warp_scroll', [
        'ADA',
        'ABA',
        'CCC'
    ], {
        A: 'minecraft:gold_nugget',
        B: 'minecraft:ender_pearl',
        C: 'minecraft:paper',
        D: 'ae2:fluix_dust'
    }
    )

    event.remove({ output: 'waystones:bound_scroll' })
    event.shaped('waystones:bound_scroll', [
        'DDD',
        'ABA',
        'CCC'
    ], {
        A: 'minecraft:gold_nugget',
        B: 'minecraft:ender_pearl',
        C: 'minecraft:paper',
        D: 'ae2:fluix_dust'
    }
    )

    event.remove({ output: 'waystones:return_scroll' })
    event.shaped('waystones:return_scroll', [
        'ADA',
        'CCC',
        '   '
    ], {
        A: 'minecraft:gold_nugget',
        C: 'minecraft:paper',
        D: 'ae2:fluix_dust'
    }
    )
}
)
