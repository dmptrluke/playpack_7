// Removes junk items from JEI

JEIEvents.hideItems(event => {

    event.hide('tconstruct:fishing_rod');
    event.hide('@ironchests');
    event.hide('mekanism:cardboard_box');
    event.hide('mekanism:upgrade_anchor');

    global.disabledBuilderCards.forEach(card => event.hide(card));

    // weird rotating wood
    event.hide('everycomp:all_woods');

    // quark glass shards
    event.hide('quark:clear_shard');
    event.hide('quark:dirty_shard');
    event.hide('quark:white_shard');
    event.hide('quark:orange_shard');
    event.hide('quark:magenta_shard');
    event.hide('quark:cyan_shard');
    event.hide('quark:blue_shard');
    event.hide('quark:brown_shard');
    event.hide('quark:green_shard');
    event.hide('quark:red_shard');
    event.hide('quark:black_shard');
    event.hide('quark:yellow_shard');
    event.hide('quark:light_blue_shard');
    event.hide('quark:lime_shard');
    event.hide('quark:purple_shard');
    event.hide('quark:pink_shard');
    event.hide('quark:gray_shard');
    event.hide('quark:light_gray_shard');
  })
