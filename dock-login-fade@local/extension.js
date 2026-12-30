import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const FADE_MS = 240;
const SETTLE_MS = 90;
const LIMIT_MS = 2600;
const elapsed = () => GLib.get_monotonic_time() / 1000;

function hasBlur(box) {
    return box.get_children().some(c => c.get_name() === 'bms-dash-backgroundgroup');
}

export default class DockLoginFade extends Extension {
    enable() {
        // Do nothing on manual enable, screen unlock, or ordinary non-delayed logins.
        const pending = GLib.build_filenamev([GLib.get_home_dir(), '.local', 'state',
            'gnome-blur-delay', 'pending']);
        if (!Main.layoutManager._startingUp || !GLib.file_test(pending, GLib.FileTest.EXISTS))
            return;

        this._boxes = new Map();
        this._deadline = elapsed() + 8000;
        this._startup = Main.layoutManager.connect('startup-complete', () => {
            this._deadline = elapsed() + LIMIT_MS;
        });
        this._destroy = Main.uiGroup.connect('destroy', () => this.disable());
        this._added = Main.uiGroup.connect('child-added', (_parent, child) => this._track(child));
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 40, () => {
            try {
                if (this._tick())
                    return GLib.SOURCE_CONTINUE;
            } catch (error) {
                console.error(error);
            }
            this._timer = 0;
            this.disable();
            return GLib.SOURCE_REMOVE;
        });
        for (const child of Main.uiGroup.get_children())
            this._track(child);
    }

    _track(dock) {
        if (dock.get_name() !== 'dashtodockContainer')
            return;
        // This box contains both the native dash and its Blur my Shell sibling.
        // Leave the native slide, hover, icon opacity, allocation and struts alone.
        const box = dock._slider?.get_child?.();
        if (box?.get_name() !== 'dashtodockBox' || this._boxes.has(box) ||
            box.opacity !== 255 || hasBlur(box))
            return;
        const item = {destroy: box.connect('destroy', () => this._boxes?.delete(box))};
        this._boxes.set(box, item);
        box.opacity = 0;
        console.log('[Dock Login Fade] holding dock');
    }

    _tick() {
        const now = elapsed();
        if (now >= this._deadline + 600)
            return false;
        if (Main.layoutManager._startingUp)
            return true;
        for (const [box, item] of this._boxes) {
            if (item.fading)
                continue;
            if (hasBlur(box))
                item.ready ??= now;
            else
                item.ready = null;
            const ready = item.ready != null && now - item.ready >= SETTLE_MS;
            if (!ready && now < this._deadline)
                continue;
            item.fading = true;
            console.log('[Dock Login Fade] fading in: ' + (ready ? 'blur attached' : 'timeout'));
            box.ease({
                opacity: 255,
                duration: FADE_MS,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onStopped: () => {
                    if (this._boxes?.get(box) === item)
                        this._release(box, item);
                },
            });
        }
        return this._boxes.size > 0 || now < this._deadline;
    }

    _release(box, item) {
        this._boxes.delete(box);
        box.disconnect(item.destroy);
        if (item.fading)
            box.remove_transition('opacity');
        box.opacity = 255;
    }

    disable() {
        if (!this._boxes)
            return;
        if (this._timer)
            GLib.Source.remove(this._timer);
        this._timer = 0;
        Main.uiGroup.disconnect(this._added);
        Main.uiGroup.disconnect(this._destroy);
        Main.layoutManager.disconnect(this._startup);
        for (const [box, item] of this._boxes)
            this._release(box, item);
        this._boxes = null;
    }
}
