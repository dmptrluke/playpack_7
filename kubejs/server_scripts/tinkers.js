ServerEvents.tags('item', event => {
    // The broader melee and ranged tags also include pickaxes and fishing rods.
    event.add('playpack:tinkers_weapons', [
        '#tconstruct:modifiable/melee/primary',
        '#tconstruct:modifiable/ranged/bows',
        '#tconstruct:modifiable/staffs',
        '#tconstruct:modifiable/ammo/thrown',
        'constructs_casting:eldritch_staff',
        'constructs_casting:wand'
    ]);
});
