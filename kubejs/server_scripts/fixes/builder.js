ServerEvents.recipes(event => {
    // Include conversions between clearing and dirt-replacing cards.
    global.disabledBuilderCards.forEach(card => event.remove({ output: card }));
});
