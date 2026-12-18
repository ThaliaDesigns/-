# 准点开溜

《准点开溜》是一款以办公室准点下班为主题的 3D 休闲逃脱游戏。玩家需在限定时间内收集签字，躲避老板与临时会议，最终赶上电梯。项目支持单人挑战和双人实时合作。

## 在线体验

GitHub Pages 发布入口是根目录的 `index.html`。该文件包含游戏所需的界面、JavaScript、Three.js/WebGL 代码和视觉资源，可直接通过静态托管运行单人游戏。

## 双人联机

双人游戏需要 Node.js 后端。GitHub Pages 是静态托管服务，不能运行此仓库中的联机服务器。

- 完整服务端：`server/server.cjs`、`server/simulation.cjs`
- Windows 启动：运行 `启动联机.cmd`
- 手动启动：`node server/server.cjs`
- 后端测试：`npm test`
- 可通过 Docker 构建服务端：`docker build -t office-escape .`

两位玩家需要打开同一个后端网站。联机大厅里，房主创建房间，搭档输入六位房间号加入。

## 源码与构建

- `src/game.js`：玩法、人物、场景、镜头与联机渲染客户端
- `src/coop-client.js`：房间、SSE 同步和输入客户端
- `src/template.html`：游戏界面与样式
- `src/sound.js`、`src/ticket.js`：音效与战报
- `src/three/`：Three.js 本项目所需模块
- `build.cjs`：从源码生成 `play/准点开溜.html`
- `play/准点开溜.html`：可独立运行的游戏页面
- `server/`：双人房间与实时游戏模拟

使用 Node.js 18+。在仓库根目录运行 `npm install` 后，可通过 `npm run build` 重新构建页面。

第三方许可证见 `THIRD-PARTY-NOTICES.md`。
