// Both mixer recipes require the empty forge:slimeball/blood tag.
ServerEvents.recipes(event => {
    event.remove({ id: 'createaddition:compat/tconstruct/pig_iron' });
    event.remove({ id: 'createaddition:compat/tconstruct/pig_iron_2' });
});
