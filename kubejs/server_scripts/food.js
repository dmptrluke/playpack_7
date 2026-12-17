ServerEvents.recipes(event => {
    // Abnormals Delight disables both Farmer's Delight recipes when Neapolitan is loaded.
    // Match the machines' 250 mB bottles in both directions.
    event.remove({ id: 'neapolitan:milk/milk_bucket_from_bottles' });
    event.remove({ id: 'neapolitan:milk/milk_bottles_from_bucket' });
    event.shapeless('4x farmersdelight:milk_bottle', ['#forge:buckets/milk', '4x minecraft:glass_bottle'])
        .id('playpack:milk_bottles_from_bucket');
    event.shapeless('minecraft:milk_bucket', ['minecraft:bucket', '4x farmersdelight:milk_bottle'])
        .id('playpack:milk_bucket_from_bottles');

    // Keep Create's Farmer's Delight filling and emptying recipes.
    event.remove({ id: 'create:filling/compat/neapolitan/milk_bottle' });
    event.remove({ id: 'create:emptying/compat/neapolitan/milk_bottle' });
    event.remove({ id: 'brewinandchewin:filling/create/milk_bottle' });
    event.remove({ id: 'brewinandchewin:emptying/create/milk_bottle' });

    // Keep Central Kitchen's milk and chocolate recipe for hot cocoa.
    event.remove({ id: 'sliceanddice:filling/hot_cocoa_from_fluid' });

    // Remove the competing recipe so cutting boards and placed pies both give Central Kitchen slices.
    event.remove({ id: 'farmersdelight:cutting/pumpkin_pie' });
});
