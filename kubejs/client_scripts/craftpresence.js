// CraftPresence syncs saved bindings after Default Options runs.
// Keep grave accent available for Relics and F10 for Jade.
ClientEvents.loggedIn(() => {
    const options = Client.options;
    for (let key of options.keyMappings) {
        if (key.getName() !== 'key.craftpresence.config_keycode.name') continue;
        if (String(key.getKeyModifier()) !== 'NONE') return;
        if (!['key.keyboard.grave.accent', 'key.keyboard.f10'].includes(key.saveString())) return;

        const InputConstants = Java.loadClass('com.mojang.blaze3d.platform.InputConstants');
        const KeyMapping = Java.loadClass('net.minecraft.client.KeyMapping');
        options.setKey(key, InputConstants.UNKNOWN);
        KeyMapping.resetMapping();
        return;
    }
});
