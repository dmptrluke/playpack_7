ServerEvents.recipes(event => {
    // Neapolitan uses three bottles per bucket. Farmer's Delight and the machines use four.
    event.remove({ id: 'neapolitan:milk/milk_bucket_from_bottles' });
    event.remove({ id: 'neapolitan:milk/milk_bottles_from_bucket' });
    event.replaceInput({ id: 'farmersdelight:milk_bottle' }, 'minecraft:milk_bucket', '#forge:buckets/milk');

    // Keep Create's Farmer's Delight filling and emptying recipes.
    event.remove({ id: 'create:filling/compat/neapolitan/milk_bottle' });
    event.remove({ id: 'create:emptying/compat/neapolitan/milk_bottle' });
    event.remove({ id: 'brewinandchewin:filling/create/milk_bottle' });
    event.remove({ id: 'brewinandchewin:emptying/create/milk_bottle' });
});
