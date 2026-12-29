# 五行疾走 · 裂地

高机动第一人称网页射击游戏。滑墙、蹬墙、弹反，使用金木水火土五种技能改造体素战场。支持电脑键鼠和手机横屏触控。

![多人训练场](preview.png)

## 网页试玩

在 GitHub 仓库 Settings → Pages 选择 Deploy from a branch，分支 main，目录 /docs，保存后点击 Visit site。Pages 提供单人训练和人机对战，不运行联机服务。修改 docs 目录并提交后，Pages 自动更新。

## 多人联机

安装 Node.js 22+，在仓库根目录依次运行 npm install、npm test、npm start。浏览器打开 http://localhost:8787 ，同一可信局域网内的设备扫描终端二维码。输入四位房号加入房间。多人训练房最多 8 名玩家和 3 个移动靶。

## 操作

WASD 移动，Shift 冲刺，Ctrl 滑铲，空格跳跃或蹬墙。左键射击，右键瞄准或弹反，Q 技能，E 阵术，1/2/3 切武器，B 训练换装，P 设置。

## 源码

docs 内包含客户端、体素地图和共享模拟逻辑。server.mjs 负责 WebSocket 联机，verify.mjs 为规则测试。Three.js 许可见 [three-LICENSE.txt](docs/three-LICENSE.txt)。
