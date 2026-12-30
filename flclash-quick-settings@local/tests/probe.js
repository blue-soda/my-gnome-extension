import Gio from 'gi://Gio';
import {Controller, tray} from '../client.js';

const cancel = new Gio.Cancellable();
const state = await tray(cancel);
print(!state ? 'App stopped' : state.running ? 'Running' : 'Paused');
if (state?.running) {
    const client = new Controller();
    try {
        const text = await client.subtitle(cancel);
        print('Node label length:', text.length);
        if (['节点未知', '规则分流'].includes(text))
            throw new Error(text);
    } finally {
        client.destroy();
    }
}
