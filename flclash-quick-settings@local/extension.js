import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as QuickSettings from 'resource:///org/gnome/shell/ui/quickSettings.js';

import {Controller, showWindow, toggle, tray} from './client.js';

export default class FlClashExtension extends Extension {
    enable() {
        this._actions = new Gio.Cancellable();
        this._indicator = new QuickSettings.SystemIndicator();

        // Keep the native split-button layout without QuickMenuToggle's submenu.
        this._tile = new QuickSettings.QuickSettingsItem({
            style_class: 'quick-toggle-has-menu',
        });
        const row = new St.BoxLayout({x_expand: true});
        this._tile.set_child(row);
        this._main = new QuickSettings.QuickToggle({
            title: 'FlClash',
            subtitle: '正在读取…',
            x_expand: true,
            toggle_mode: false,
            gicon: new Gio.FileIcon({file: this.dir.resolve_relative_path('icons/flclash-symbolic.svg')}),
        });
        this._arrow = new St.Button({
            style_class: 'quick-toggle-menu-button icon-button',
            child: new St.Icon({icon_name: 'go-next-symbolic'}),
            accessible_name: '打开 FlClash',
            can_focus: true,
            y_expand: true,
        });
        row.add_child(this._main);
        row.add_child(new St.Widget({style_class: 'quick-toggle-separator'}));
        row.add_child(this._arrow);
        this._main.connect('clicked', () => this._toggle());
        this._arrow.connect('clicked', () => this._open());
        this._indicator.quickSettingsItems.push(this._tile);
        const settings = Main.panel.statusArea.quickSettings;
        settings.addExternalIndicator(this._indicator);
        this._menu = settings.menu;
        this._signal = this._menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                this._start();
            else
                this._stop();
        });
        if (this._menu.isOpen)
            this._start();
    }

    _start() {
        this._stop();
        this._controller = new Controller();
        this._refresh();
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 2000, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stop() {
        if (this._timer)
            GLib.Source.remove(this._timer);
        this._timer = 0;
        this._request?.cancel();
        this._request = null;
        this._controller?.destroy();
        this._controller = null;
    }

    _display(checked, text) {
        this._tile.checked = this._main.checked = this._arrow.checked = checked;
        this._main.subtitle = text;
    }

    async _refresh() {
        if (this._request || this._busy || !this._controller)
            return;
        const request = this._request = new Gio.Cancellable();
        let state;
        try {
            state = await tray(request);
            if (request.is_cancelled())
                return;
            if (!state?.running) {
                this._display(false, state ? '已暂停' : '未启动');
                return;
            }
            const node = await this._controller.subtitle(request);
            if (!request.is_cancelled())
                this._display(true, node);
        } catch {
            if (!request.is_cancelled())
                this._display(!!state?.running, state ? '节点不可用' : '托盘不可用');
        } finally {
            if (this._request === request)
                this._request = null;
        }
    }

    async _toggle() {
        if (this._busy)
            return;
        const cancel = this._actions;
        this._busy = true;
        this._request?.cancel();
        try {
            const state = await tray(cancel);
            if (cancel.is_cancelled())
                return;
            if (!state) {
                this._open();
                return;
            }
            this._main.subtitle = state.running ? '正在暂停…' : '正在恢复…';
            await toggle(state, cancel);
        } catch {
            if (!cancel.is_cancelled())
                Main.notify('FlClash', '无法切换代理，请在应用中检查托盘状态。');
        } finally {
            if (!cancel.is_cancelled()) {
                this._settle = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 650, () => {
                    this._settle = 0;
                    this._busy = false;
                    this._refresh();
                    return GLib.SOURCE_REMOVE;
                });
            }
        }
    }

    async _open() {
        const cancel = this._actions;
        if (this._retry) {
            GLib.Source.remove(this._retry);
            this._retry = 0;
        }
        this._menu.close();
        try {
            await showWindow(cancel);
        } catch {
            if (cancel.is_cancelled())
                return;
            try {
                const app = Shell.AppSystem.get_default().lookup_app('FlClash.desktop');
                app.activate();
                // Silent startup may leave the application in the tray.
                this._retry = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1800, () => {
                    this._retry = 0;
                    showWindow(cancel).catch(() => {});
                    return GLib.SOURCE_REMOVE;
                });
            } catch {
                Main.notify('FlClash', '无法打开 FlClash，请确认应用已安装。');
            }
        }
    }

    disable() {
        this._menu.disconnect(this._signal);
        this._stop();
        this._actions.cancel();
        for (const id of [this._settle, this._retry]) {
            if (id)
                GLib.Source.remove(id);
        }
        this._settle = this._retry = 0;
        this._busy = false;
        this._tile.destroy();
        this._indicator.destroy();
        this._tile = this._main = this._arrow = this._indicator = this._menu = null;
    }
}
