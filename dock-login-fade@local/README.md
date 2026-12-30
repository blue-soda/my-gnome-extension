# Dock Login Fade

在 GNOME Shell 51 首次登录时，等 Blur my Shell 创建 Dock 背景后，将图标和背景一起淡入。直接进入桌面、登录进入概览均使用相同逻辑。Blur my Shell 随 GNOME 启动。升级自第一版时先停用旧的 `gnome-blur-delay.service`，确认 Blur 已启用。

## 行为

- 仅当 Shell 仍在启动且 Blur my Shell 在有效启用名单中时运行。手动启用、普通解锁、未启用 Blur 的登录均跳过。
- 在 Dash to Dock 把 `dashtodockContainer` 加入界面时，将其 `dashtodockBox` 透明度暂置为零，保留布局和原生动画。独立处理各显示器。依赖 Dash to Dock 111 的私有层级和 Blur my Shell 81 的背景名称，升级后需要复核。
- 每 40 ms 检查 `bms-dash-backgroundgroup` 是否已挂载，持续至少 90 ms 后用 240 ms 淡入。检测到背景挂载不代表已测得 GPU 的实际呈现时间。
- Shell 启动完成 0.9 秒后即使没有模糊也开始显示。另有 600 ms 的动画兜底。若未收到启动完成信号，约 8.6 秒后清理。关闭扩展时立即恢复透明度，停止定时器并解绑信号。
- 不改变 Dock 的自动隐藏、固定位置、模糊参数或其他扩展的代码。透明期间 Dock 的原生鼠标响应仍可能存在。模糊加载本身的主线程开销仍在。

## 安装与检查

在此目录用普通用户执行 `./install.sh`。脚本仅复制 metadata.json、extension.js 到用户扩展目录，保留现有插件名单并添加本扩展。下一次登录加载。无需额外的 systemd 服务。

```bash
gnome-extensions info dock-login-fade@local
gnome-extensions info blur-my-shell@aunetx
journalctl -b _UID="$(id -u)" _COMM=gnome-shell -g 'Dock Login Fade' -o short-monotonic
```

正常会看到 holding dock 和 fading in 后的 blur attached。若看到 timeout，检查模糊和 Dock 是否启用，以及两个扩展的层级是否改变。

仅撤销淡入可执行 `gnome-extensions disable dock-login-fade@local`，Blur 继续随 GNOME 正常启动。需要再启用时使用 `gnome-extensions enable dock-login-fade@local`。更改时序可调整 extension.js 顶部常量，重新安装并在下次登录验证。
