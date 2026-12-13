/* 
 * ServerEvents.recipes() is a function that accepts another function,
 * called the "callback", as a parameter. The callback gets run when the 
 * server is working on recipes, and then we can make our own changes.
 * When the callback runs, it is also known as the event "firing". 
*/

ServerEvents.recipes(event => { //listen for the "recipes" server event.
    // You can replace `event` with any name you like, as 
    // long as you change it inside the callback too!

    // This part, inside the curly braces, is the callback.
    // You can modify as many recipes as you like in here,
    // without needing to use ServerEvents.recipes() again.

    event.remove({ output: 'buildinggadgets2:gadget_building' })
    event.shaped('buildinggadgets2:gadget_building', [
        'ACA',
        'DBD', 
        'AEA'
    ], {
        A: '#forge:ingots/iron',
        B: 'thermal:redstone_servo',
        C: 'ae2:fluix_pearl',
        D: '#forge:gears/copper',
        E: 'thermal:flux_capacitor'
    }
    )

    event.remove({ output: 'buildinggadgets2:gadget_exchanging' })
    event.shaped('buildinggadgets2:gadget_exchanging', [
        'ACA',
        'DBD', 
        'AEA'
    ], {
        A: '#forge:ingots/iron',
        B: 'thermal:redstone_servo',
        C: 'ae2:fluix_pearl',
        D: '#forge:gears/invar',
        E: 'thermal:flux_capacitor'
    }
    )

    event.remove({ output: 'buildinggadgets2:gadget_copy_paste' })
    event.shaped('buildinggadgets2:gadget_copy_paste', [
        'ACA',
        'DBD', 
        'AEA'
    ], {
        A: '#forge:ingots/iron',
        B: 'thermal:redstone_servo',
        C: 'ae2:fluix_pearl',
        D: '#forge:gears/emerald',
        E: 'thermal:flux_capacitor'
    }
    )

    event.remove({ output: 'buildinggadgets2:gadget_destruction' })
    event.shaped('buildinggadgets2:gadget_destruction', [
        'ACA',
        'DBD', 
        'AEA'
    ], {
        A: '#forge:ingots/lead',
        B: 'thermal:redstone_servo',
        C: 'ae2:fluix_pearl',
        D: '#forge:gears/silver',
        E: 'thermal:flux_capacitor'
    }
    )

    event.remove({ output: 'buildinggadgets2:gadget_cut_paste' })
    event.shaped('buildinggadgets2:gadget_cut_paste', [
        'ACA',
        'DBD', 
        'AEA'
    ], {
        A: '#forge:ingots/lead',
        B: 'thermal:redstone_servo',
        C: 'ae2:fluix_pearl',
        D: '#forge:gears/signalum',
        E: 'thermal:flux_capacitor'
    }
    )
})