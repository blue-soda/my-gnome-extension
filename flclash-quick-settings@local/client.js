import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

import {matchTarget, nodeName, runAction} from './model.js';

const APP = 'com.follow.clash';
const DBUS = 'org.freedesktop.DBus';
const MENU = 'com.canonical.dbusmenu';
const ADDRESS = '127.0.0.1:9090';
const decoder = new TextDecoder();

function call(name, path, iface, method, args, cancel) {
    return new Promise((resolve, reject) => {
        Gio.DBus.session.call(name, path, iface, method, args, null,
            Gio.DBusCallFlags.NO_AUTO_START, 1500, cancel, (bus, result) => {
                try {
                    resolve(bus.call_finish(result).recursiveUnpack());
                } catch (e) {
                    reject(e);
                }
            });
    });
}

export async function tray(cancel) {
    const [names] = await call(DBUS, '/org/freedesktop/DBus', DBUS,
        'ListNames', null, cancel);
    if (!names.includes(APP))
        return null;
    const [pid] = await call(DBUS, '/org/freedesktop/DBus', DBUS,
        'GetConnectionUnixProcessID', new GLib.Variant('(s)', [APP]), cancel);
    // FlClash owns both a GTK application and a separate StatusNotifierItem.
    const name = names.find(n => n.startsWith(`org.kde.StatusNotifierItem-${pid}-`));
    if (!name)
        throw new Error('托盘尚未就绪');
    const [, [, , items]] = await call(name, '/MenuBar', MENU, 'GetLayout',
        new GLib.Variant('(iias)', [0, 1, ['label', 'enabled']]), cancel);
    const action = runAction(items.filter(([, props]) => props.enabled !== false));
    if (!action)
        throw new Error('无法识别托盘操作');
    return {name, ...action};
}

export async function toggle(state, cancel) {
    await call(state.name, '/MenuBar', MENU, 'Event',
        new GLib.Variant('(isvu)', [state.id, 'clicked', new GLib.Variant('i', 0), 0]), cancel);
}

export async function showWindow(cancel) {
    await call(APP, '/com/follow/clash', 'org.gtk.Actions', 'Activate',
        new GLib.Variant('(sava{sv})', ['activate-window', [], {}]), cancel);
}

async function readSecret(cancel) {
    const prefs = Gio.File.new_for_path(GLib.build_filenamev([
        GLib.get_user_data_dir(), APP, 'shared_preferences.json']));
    const bytes = await new Promise((resolve, reject) => {
        prefs.load_contents_async(cancel, (file, result) => {
            try {
                resolve(file.load_contents_finish(result)[1]);
            } catch (e) {
                reject(e);
            }
        });
    });
    const config = JSON.parse(JSON.parse(decoder.decode(bytes))['flutter.config']).patchClashConfig;
    if (config['external-controller'] !== ADDRESS || !config.secret)
        throw new Error('外部控制未配置');
    return config.secret;
}

export class Controller {
    constructor() {
        // Never send a controller token through the system proxy or a redirect.
        this._session = new Soup.Session({
            timeout: 3,
            proxy_resolver: Gio.SimpleProxyResolver.new(null, null),
        });
    }

    _get(path, secret, cancel) {
        const msg = Soup.Message.new('GET', `http://${ADDRESS}/${path}`);
        msg.add_flags(Soup.MessageFlags.NO_REDIRECT);
        msg.get_request_headers().replace('Authorization', `Bearer ${secret}`);
        return new Promise((resolve, reject) => {
            this._session.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, cancel, (session, result) => {
                try {
                    const bytes = session.send_and_read_finish(result);
                    if (msg.get_status() !== Soup.Status.OK)
                        throw new Error('控制接口不可用');
                    resolve(JSON.parse(decoder.decode(bytes.get_data())));
                } catch (e) {
                    reject(e);
                }
            });
        });
    }

    async subtitle(cancel) {
        const secret = await readSecret(cancel);
        const {mode} = await this._get('configs', secret, cancel);
        if (mode.toLowerCase() === 'direct')
            return '直连';
        let target = 'GLOBAL';
        if (mode.toLowerCase() === 'rule') {
            // Large rule lists only need fetching once per panel opening.
            if (!this._target) {
                const {rules} = await this._get('rules', secret, cancel);
                this._target = matchTarget(rules);
            }
            target = this._target;
            if (!target)
                return '规则分流';
        }
        const {proxies} = await this._get('proxies', secret, cancel);
        if (!Object.hasOwn(proxies, target))
            this._target = null;
        return nodeName(proxies, target);
    }

    destroy() {
        this._session.abort();
    }
}
