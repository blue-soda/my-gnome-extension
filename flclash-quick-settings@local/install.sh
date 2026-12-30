#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
uuid=flclash-quick-settings@local
dest="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
gjs -m tests/model.js
install -d "$dest/icons"
install -m 644 metadata.json extension.js model.js client.js "$dest/"
install -m 644 icons/flclash-symbolic.svg "$dest/icons/"
# Shell scans the extensions directory at login. Queue activation even when
# the current session cannot yet see the newly installed extension.
python3 - "$uuid" <<'PY'
import sys
from gi.repository import Gio
uuid = sys.argv[1]
s = Gio.Settings.new('org.gnome.shell')
for key, enabled in [('disabled-extensions', False), ('enabled-extensions', True)]:
    old = list(s.get_strv(key))
    if enabled == (uuid in old):
        continue
    new = old + [uuid] if enabled else [v for v in old if v != uuid]
    if not s.set_strv(key, new):
        raise SystemExit(f'无法写入 {key}')
Gio.Settings.sync()
if s.get_boolean('disable-user-extensions'):
    print('GNOME 的用户扩展总开关处于关闭状态。')
PY
printf '安装完成 %s\n请注销并重新登录 GNOME 以加载新代码。\n' "$dest"
