ServerEvents.recipes(event => {
    event.remove({ output: 'mekanism:cardboard_box' });
});

// Prevent new pickups while letting players unpack boxes they already filled.
ServerEvents.tags('block', event => {
    // Diagonal variants must start untagged and inherit their base block's tags.
    event.add('mekanism:cardboard_blacklist', /^(?!diagonalfences:|diagonalwalls:).+$/);
});
