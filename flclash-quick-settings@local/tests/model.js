import {matchTarget, nodeName, runAction} from '../model.js';

function equal(value, expected) {
    if (value !== expected)
        throw new Error(`${value} !== ${expected}`);
}
const proxies = {
    GLOBAL: {now: 'default'},
    default: {now: 'fallback'},
    fallback: {now: 'Node 01'},
    'Node 01': {type: 'SS'},
    'Node 02': {type: 'HTTP'},
    loop: {now: 'loop'},
};
equal(matchTarget([{type: 'Domain', proxy: 'X'}, {type: 'Match', proxy: 'default'}]), 'default');
equal(nodeName(proxies, 'GLOBAL'), 'Node 01');
proxies.fallback.now = 'Node 02';
equal(nodeName(proxies, 'default'), 'Node 02');
equal(nodeName(proxies, 'DIRECT'), '直连');
equal(nodeName(proxies, 'loop'), '节点未知');
equal(nodeName(proxies, 'missing'), '节点未知');
equal(runAction([[33, {label: '暂停  (Ctrl+Alt+S)'}]]).running, true);
equal(runAction([[36, {label: '启动'}]]).running, false);
equal(runAction([[37, {label: '退出'}]]), null);
print('Model OK');
