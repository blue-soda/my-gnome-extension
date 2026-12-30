# 自研 GNOME Shell 扩展

每个扩展按 UUID 单独存放。源代码保留在这里，用户安装目录为 `~/.local/share/gnome-shell/extensions/`。更新源码后运行对应扩展的安装脚本，再注销并重新登录，GNOME Shell 就会加载新代码。

| 扩展 | 作用 | 已测试版本 |
| --- | --- | --- |
| [FlClash Quick Settings](./flclash-quick-settings@local/) | 快速设置中显示节点、暂停或恢复代理、打开应用 | GNOME Shell 51.2，FlClash 0.9.5 |
| [Dock Login Fade](./dock-login-fade@local/) | 登录时等 Dock 模糊背景就绪再淡入 | GNOME Shell 51.2 桌面与概览登录实测，Dash to Dock 111，Blur my Shell 81 |
