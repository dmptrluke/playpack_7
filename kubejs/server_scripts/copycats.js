ServerEvents.tags('item', event => {
    event.add('playpack:copycats', /^(copycats|create):copycat_.+$/);
});
