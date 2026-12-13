/* 
 * ServerEvents.recipes(callback) is a function that accepts another function,
 * called the "callback", as a parameter. The callback gets run when the 
 * server is working on recipes, and then we can make our own changes.
 * When the callback runs, it is also known as the event "firing". 
*/

// Listen for the "recipes" server event.
ServerEvents.recipes(event => {
    event.remove({ output: 'quark:blackstone_furnace' });
});

// Listen to item tag event
ServerEvents.tags('item', event => {
    // Removes all tags from this entry
    event.removeAllTagsFrom('quark:blackstone_furnace');
});
