ItemEvents.tooltip(event => {
    event.add('mekanism:digital_miner', [
        Text.gray('Maximum radius of 16 blocks'),
        Text.gray('30s per block, 10s with 8 Speed Upgrades'),
        Text.gray('Diamond ore always takes 2 minutes'),
        Text.gray('Cannot mine Ancient Debris')
    ]);
});
