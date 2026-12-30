#!/usr/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
uuid=dock-login-fade@local
dest="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$uuid"
[[ $EUID != 0 && ! -L $dest ]]
install -d "$dest"
install -m 644 metadata.json extension.js "$dest/"
/usr/bin/python3 -I -B - "$uuid" <<'PY'
from gi.repository import Gio
import sys
uuid=sys.argv[1]
s=Gio.Settings.new("org.gnome.shell")
for key,on in [('disabled-extensions',False), ('enabled-extensions',True)]:
    items=list(s.get_strv(key))
    if (uuid in items)!=on:
        if not s.set_strv(key,items+[uuid] if on else [v for v in items if v!=uuid]):
            raise SystemExit('Cannot update '+key)
Gio.Settings.sync()
PY
