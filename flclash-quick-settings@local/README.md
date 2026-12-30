# FlClash Quick Settings

适用于 GNOME Shell 51 和 FlClash 0.9.5 Linux 桌面版。已在 Fedora 45 Wayland 测试。使用 GNOME 原生快速设置控件，不额外占用顶栏，也不常驻后台进程。

## 使用

- 点击左侧暂停或恢复代理。未启动时点击将启动 FlClash。
- 右侧箭头关闭快速设置并请求显示 FlClash 窗口。
- 面板展开时立即刷新，之后每两秒刷新。收起面板即取消查询。
- 高亮表示 FlClash 正在运行。节点名过长时由 GNOME 自动省略。
- 按钮追加在系统开关之后。系统开关的数量与顺序改变时，位置也会随之变化。

规则模式取第一条 MATCH 规则的策略组，逐层跟随 `now` 解析到当前节点。其他规则命中的连接可能使用不同出口。全局模式从 GLOBAL 开始解析，直连模式显示“直连”。没有 MATCH 时显示“规则分流”。更新配置后重新展开面板可重新读取规则。

## 安装与更新

1. 在 FlClash 的常规设置中打开外部控制，地址为 `127.0.0.1:9090`，设置随机密钥。如果已配置则保留原设置。不要将密钥写入本项目。
2. 在本目录执行 `./install.sh`。脚本依赖 GJS、Python 3 和 PyGObject，仅复制运行文件并更新用户的扩展启用列表。
3. 保存工作，注销并重新登录 GNOME。运行 `gnome-extensions info flclash-quick-settings@local` 可查看状态。

## 排查

- `gjs -m tests/model.js` 测试策略组解析和托盘标签，无需启动应用。
- `gjs -m tests/probe.js` 只读检查本机托盘与控制接口，仅输出状态及节点名长度。
- “节点不可用”时检查外部控制开关、地址和密钥。扩展只访问固定的回环地址，绕过系统代理并拒绝 HTTP 重定向。密钥从 FlClash 当前用户的偏好文件中读取。
- “托盘不可用”时检查 FlClash 是否已启动完成。暂停和恢复依赖 Linux 托盘 D-Bus 菜单的中英文标签，升级或切换语言后可能需要更新 `model.js`。
- `extension.js` 负责界面、刷新与交互，`client.js` 负责 D-Bus 及 Mihomo HTTP 查询。

## 停用与卸载

登录后运行 `gnome-extensions disable flclash-quick-settings@local` 停用。执行 `gnome-extensions uninstall flclash-quick-settings@local` 可卸载已安装副本，源码不受影响。如无其他客户端使用控制接口，可在 FlClash 中关闭外部控制。
