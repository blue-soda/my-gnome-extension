// In rule mode, MATCH describes the default route, not every active connection.
export function matchTarget(rules) {
    return rules?.findLast(rule => /^(match|final)$/i.test(rule.type))?.proxy;
}

export function nodeName(proxies, target) {
    const seen = new Set();
    while (target && !seen.has(target)) {
        seen.add(target);
        if (target === 'DIRECT')
            return '直连';
        if (target === 'REJECT' || target === 'REJECT-DROP')
            return '拒绝连接';
        const item = Object.hasOwn(proxies, target) ? proxies[target] : null;
        if (!item)
            return '节点未知';
        if (!item.now)
            return target.replace(/[\r\n\t]/g, ' ').trim() || '节点未知';
        target = item.now;
    }
    return '节点未知';
}

// Tray item IDs change on every rebuild. Only accept recognized actions.
export function runAction(items) {
    for (const [id, props] of items) {
        const label = props.label?.split(/\s*[(（]/)[0].trim();
        if (/^(暂停|暫停|停止|Pause|Stop)$/i.test(label))
            return {id, running: true};
        if (/^(启动|啟動|开始|開始|恢复|恢復|运行|運行|Start|Resume)$/i.test(label))
            return {id, running: false};
    }
    return null;
}
