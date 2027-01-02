已经在群里使用机器人？发送 `#steam帮助` 查看主插件指令和可用扩展。DLC 指令默认超过 20 行时收起，发送 `#steamDLC帮助` 可以按扩展查看。要查自己的库存和游玩记录，直接阅读[绑定与切换账号](/guide/binding/)。

## 准备运行环境

Steam Plugin 是 [Miao-Yunzai](https://github.com/yoimiya-kokomi/Miao-Yunzai) 和 [TRSS-Yunzai](https://github.com/TimeRainStarSky/Yunzai) 的扩展。先让宿主机器人正常接收消息，再安装插件。

| 项目 | 需要准备什么 |
| --- | --- |
| Node.js | 推荐 24。主插件声明的范围为 `^22.13.0` 或 `>=23.4.0` |
| Git 与 pnpm | 在运行机器人的终端中可用 |
| 数据库 | Node 内置 SQLite。主插件无须单独安装数据库驱动或启动 Redis，宿主自身的依赖按其说明准备 |
| 图片 | Puppeteer 或 Canvas。只有状态动图需要系统 FFmpeg |

```bash
node --version
git --version
pnpm --version
```

## 安装主插件

打开 **Yunzai 根目录**，应能看到 `plugins` 和 `package.json`。从以下两个地址中任选一个。

### 从 GitHub 安装

```bash
git clone --depth=1 https://github.com/XasYer/steam-plugin.git ./plugins/steam-plugin
```

### 从 Gitee 安装

```bash
git clone --depth=1 https://gitee.com/xiaoye12123/steam-plugin.git ./plugins/steam-plugin
```

## 安装依赖并重启

仍在 Yunzai 根目录运行下面的命令，然后按平时的方式重启机器人。

```bash
pnpm install --filter=steam-plugin
```

首次加载会在插件的 `config/config/` 下生成配置，并在 `data/data.db` 初始化数据库。需要修改设置时，保留 `config/default_config/` 中的出厂模板。

## 验证安装

先单独发送帮助指令，确认插件接收到了消息。

```text
#steam帮助
```

再搜索一款游戏。搜索可以在尚未填写 Web API Key 时运行，便于区分加载、联网和图片渲染问题。

```text
#steam搜索 星露谷物语
```

如果收到游戏列表和 AppID，就可以继续[配置 API Key 与网络](/guide/setup/)。未出图时，按[常见问题](/guide/faq/)逐项检查。

## 下一步怎么选

- **普通玩家**可以[绑定好友码](/guide/binding/)，再查看自己的游戏库。
- **群主和维护者**可以检查[推送开关](/guide/push/)，按需安装[网页后台](/guide/admin/)。
- **扩展作者**可以从[第一个 DLC](/dlc/quickstart/)开始。主插件默认不附带任何 DLC。
