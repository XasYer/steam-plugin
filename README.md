# Steam Plugin

<div align="center">

**提供 steam 相关功能**

[使用手册](https://xasyer.github.io/steam-plugin/) · [指令速查](https://xasyer.github.io/steam-plugin/commands/) · [网页后台](https://github.com/XasYer/steam-admin) · [只读演示](https://xasyer.github.io/steam-admin/)

<br/>

![GitHub release (latest by date)](https://img.shields.io/github/v/release/XasYer/steam-plugin)
![GitHub stars](https://img.shields.io/github/stars/XasYer/steam-plugin?style=social)
![GitHub forks](https://img.shields.io/github/forks/XasYer/steam-plugin?style=social)
![GitHub license](https://img.shields.io/github/license/XasYer/steam-plugin)
![GitHub issues](https://img.shields.io/github/issues/XasYer/steam-plugin)
![GitHub pull requests](https://img.shields.io/github/issues-pr/XasYer/steam-plugin)
![GitHub repo size](https://img.shields.io/github/repo-size/XasYer/steam-plugin)
<br/>

<img src="https://count.getloli.com/get/@XasYer-steam-plugin?theme=rule34" />

</div>

![Star History Chart](https://api.star-history.com/svg?repos=XasYer/steam-plugin&type=Date)

## **注意**

1. 建议先[申请 Steam Web API Key](https://steamcommunity.com/dev/apikey)。玩家资料、游戏数值统计等功能需要 Key。未配置时仍可搜索游戏、查询公开愿望单和成就。Steam 昵称可能回退为 QQ 昵称或 SteamID。

相关链接:

- [Steam Web API 说明](https://partner.steamgames.com/doc/webapi_overview/auth)
- [申请API Key](https://steamcommunity.com/dev/apikey)
- [Steam API 条款](https://steamcommunity.com/dev/apiterms)

2. Steam 是国外网站, 所以通常需要配置代理或反代链接, 否则可能会出现连接超时, 通常会返回: `timeout of 5000ms exceeded`

## 介绍

Steam Plugin 是 [Miao-Yunzai](https://github.com/yoimiya-kokomi/Miao-Yunzai) 和 [TRSS-Yunzai](https://github.com/TimeRainStarSky/Yunzai) 的扩展插件，提供群友状态播报、Steam 库存查询和愿望单查询等功能。

## 安装

建议使用 Node.js 24 LTS，支持范围为 `^22.13.0 || >=23.4.0`。插件使用内置的 [node:sqlite](https://nodejs.org/api/sqlite.html)，无需另装数据库驱动。

升级前请停机备份 `data/data.db`，如有登录密钥请单独保管。保留原数据库路径，启动时会自动补齐缺少的表和索引。历史游戏缓存中如有重复的 AppID，将保留最近更新的一条。

### 使用 GitHub 安装

```bash
git clone --depth=1 https://github.com/XasYer/steam-plugin.git ./plugins/steam-plugin
```

### 使用 Gitee 安装

```bash
git clone --depth=1 https://gitee.com/xiaoye12123/steam-plugin.git ./plugins/steam-plugin
```

### 安装依赖

```bash
pnpm install --filter=steam-plugin
```

主插件使用 SQLite 保存推送进度和 API 统计，临时缓存保存在进程内，无需另行配置 Redis。宿主框架自身的依赖请按其安装说明处理。升级时不会读取旧 Redis 数据，已有游玩和上下线订阅首次成功采样时只记录状态。建议同步更新使用缓存的 DLC。

## DLC 扩展

项目默认不安装任何 DLC。机器人主人可以使用下方指令安装可信的扩展，发送 `#steam更新DLC 目录名` 更新并重载。安装和更新会按需[安装生产依赖](./dlc/README.md#自动安装依赖)，也可以用 `#steam安装DLC依赖 目录名` 单独修复。手动部署时将扩展放到 `steam-plugin/dlc/<目录名>/index.js`，备好依赖后发送 `#steam加载DLC 目录名`。

### 网页后台

[steam-admin](https://github.com/XasYer/steam-admin) 可管理插件配置、用户绑定、推送、定时任务和扩展。先更新主插件并重启机器人，再用主人账号发送以下指令。

```text
#steam安装DLC https://github.com/XasYer/steam-admin.git
```

安装后由主人私聊机器人发送 `#steam后台`，获取本机地址和一次性登录码。请勿转发登录码或带码链接。[安装与远程访问](https://xasyer.github.io/steam-plugin/guide/admin/) · [使用模拟数据体验后台](https://xasyer.github.io/steam-admin/)

后台的 `main` 分支提供运行文件，`#steam更新DLC steam-admin` 可以直接升级。前端源码、构建工具和开发依赖在 [steam-admin 的 dev 分支](https://github.com/XasYer/steam-admin/tree/dev#分支与开发)。

### 扫码登录

扫码登录和依赖个人授权的功能已迁至可选的 [steam-auth](https://github.com/XasYer/steam-auth) 扩展。仅使用好友码绑定、公开查询和游玩状态推送时无需安装。首次从主插件内置登录切换到扩展时需要重新扫码，请先阅读[授权注意事项](https://github.com/XasYer/steam-auth#使用前注意事项)。机器人主人更新主插件并重启后，可发送以下指令安装并加载扩展。

```text
#steam安装DLC https://github.com/XasYer/steam-auth.git
```

已安装 `steam-auth` 的用户请同步更新主插件和扩展，重启机器人。保留原数据库、扩展目录名和密钥后，有效的扩展登录会话可以继续使用。其他使用旧数据库接口的扩展需要按[数据库开发说明](./dlc/README.md#数据库和缓存)更新。

### 管理和开发

使用 `#steamDLC列表` 查看状态，`#steamDLC详情 目录名` 查看依赖和耗时。支持热重载、停用、卸载，也可通过 `#steam设置` 或锅巴面板调整配置。

DLC 还可以作为[界面主题](./dlc/README.md#界面主题)，单独替换帮助、状态、库存、推送等图片。主题支持 Puppeteer 和 Canvas，停用后自动切换到其他已启用的主题或内置样式。

开发者可以使用声明式指令或沿用内置模块的 `App` 写法，也可以单独注册定时任务和事件。两种写法都支持在 `cfg` 中设置指令权限和优先级。安装步骤、配置说明和示例见 [DLC 扩展指南](./dlc/README.md)。本地安装的 DLC 及其生成的配置文件均由 Git 忽略。

## 功能

[玩家名片](#profile) · [库存和愿望单](#library) · [成就和统计](#achievement) · [搜索和游戏详情](#store) · [商店特惠](#discounts) · [排行榜](#charts) · [群友查询](#group) · [游玩和状态推送](#activity) · [新增和降价推送](#notifications)

<details>
<summary>查看完整帮助图（#steam帮助）</summary>

![帮助图](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/help.jpg)

</details>

以下示例由插件使用模拟数据生成。玩家资料、群友动态、游玩时长和价格均为虚构，名片中的好友码和二维码仅供展示。

[预览原图](https://github.com/XasYer/steam-plugin/tree/docs/docs/previews)集中保存在 `docs` 分支。按上方 `--depth=1` 的方式安装 `main` 时无需下载预览图，机器人会根据实际数据生成自己的图片。

示例中的「阿橘」是 QQ 群名片，「Mikan」是同一位玩家的 Steam 昵称。玩家名片以 Steam 昵称为主，库存、群友查询和个人动态以 QQ 群名片为主，没有群名片时使用 QQ 昵称。两个名字相同或只能获取一个时只显示一次。直接查询未绑定的好友码或 SteamID 时只展示 Steam 资料。

> `#steam设置` 系列指令仅限机器人主人使用。插件生成的列表、统计、库存海报、商店图片、帮助和设置面板等都可用 `#steam设置图片1` 选择 Puppeteer，或用 `#steam设置图片2` 选择 Canvas。玩家状态名片固定使用 Canvas，年度回顾沿用 Steam 分享原图。
> 两种模板都可用时，Puppeteer 截图失败或超时会自动改用 Canvas 生成本次图片。两次尝试共用 30 秒，之后的请求仍按原设置渲染。

<a name="profile"></a>

### 玩家名片

发送 `#steam状态` 或 `#steam信息` 查看名片。名片右侧展示 Steam 个人资料背景，左侧根据背景主色搭配浅色底。没有个人背景时，右侧会显示草地上的猫咪。离线时会显示最后在线时间。

游戏中会显示游戏名和封面。如果游戏向 Steam 提供了可见的活动信息，游戏名下方还会显示当前地图、模式或进度。读取迷你资料失败时，插件会改用原来的等级接口，名片保留游戏名和封面。

| 在线 | 游戏中 |
| --- | --- |
| ![阿橘的在线名片，背景为湖泊和森林](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/profile-online.jpg) | ![阿橘正在玩星露谷物语，游戏名下方显示当前活动](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/profile-playing.jpg) |

<details>
<summary>查看默认背景、离线名片和动态头像效果</summary>

| 默认背景 · 在线 | 默认背景 · 离线 |
| --- | --- |
| ![在线时，草地上的猫咪抬爪打招呼](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/profile-default.jpg) | ![离线时，草地上的猫咪趴下小睡](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/profile-default-offline.jpg) |

名片默认由 Canvas 生成静态图。发送 `#steam设置状态gif开启` 后，插件会用系统中的 FFmpeg 合成动态头像、头像框或背景。没有动态素材或合成失败时，仍会发送静态图。

| 离线 | 动态头像 GIF |
| --- | --- |
| ![离线名片显示最后在线时间](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/profile-offline.jpg) | ![动态名片中的像素猫会眨眼](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/profile-animated.gif) |

</details>

<a name="library"></a>

### 库存和愿望单

`#steam库存` 默认按累计游玩时长排列游戏，卡片配色取自各自的封面。库存封面墙、愿望单、最近游玩和新增游戏推送会先应用展示上限，再按实际展示的项目数选列。

| 网格项目数 | 列数 |
| --- | --- |
| 1 | 1 |
| 2～4 | 2 |
| 5～17 | 3 |
| 18～29 | 4 |
| 30～49 | 5 |
| 50 及以上 | 6 |

下图的 31 款游戏排成五列。为了避免最后一行只剩一款，最后 6 款分成两行，每行 3 款居中展示。发送 `#steam设置隐藏15` 后，只展示前 15 款，自动改成三列。顶部的时长仍按全部 31 款游戏统计。

![五列库存封面墙，展示全部 31 款游戏](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/inventory-wide.jpg)

<details>
<summary>对比三列封面墙和海报拼贴</summary>

`#steam库存图片` 会按累计游玩时长调整海报大小，缺少竖版海报时显示横幅和游戏名。要让 `#steam库存` 默认显示拼贴，发送 `#steam设置库存模式2`。用 `#steam设置库存模式1` 可切回封面墙。

| 三列封面墙，展示前 9 款 | 海报拼贴，展示全部 31 款 |
| --- | --- |
| ![三列封面墙列出游戏名、AppID 和时长](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/inventory-gallery.jpg) | ![库存海报拼贴中游玩时长较多的游戏占据更大面积](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/inventory-posters.jpg) |

</details>

<details>
<summary>查看家庭库存和私密库存</summary>

启用 `steam-auth` 并登录后，`#steam家庭库存` 会排除自己拥有的游戏，再按累计游玩时长排序。`#steam私密库存` 按 Steam 返回的顺序展示，接口未提供时长，卡片只列出游戏名和 AppID。两条指令都使用库存封面墙，沿用最大展示数量设置并自动选列。

| 家庭库存 | 私密库存 |
| --- | --- |
| ![家庭库存排除自己拥有的 2 款游戏后展示前 6 款](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/inventory-family.jpg) | ![私密库存展示 6 款游戏的封面、名称和 AppID](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/inventory-private.jpg) |

</details>

<details>
<summary>查看最近游玩的时长分布和封面</summary>

`#steam最近游玩` 按近两周游玩时长排序。横幅突出玩得最多的游戏，卡片配色取自封面。分布条的颜色对应卡片上的排名，最多单列前五款，其余时长合并为「其他」。只有一款游戏或没有时长记录时，省去分布条。

最近游玩沿用库存的展示上限，隐藏的游戏仍计入总款数和总时长。展示一两款时用整行横幅，3 款起只保留首款横幅。下方按剩余封面数量套用上表，展示 51 款时开始排六列。

| 5 款游戏，两列 | 16 款游戏，三列 |
| --- | --- |
| ![近两周共玩了 15 小时 48 分钟，游戏排名与占比颜色相同](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/recent.jpg) | ![近两周玩过 16 款游戏，前五款之外的时长合并为其他](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/recent-many.jpg) |

展示 25 款时，首款下方的 24 款排成 6 行，每行 4 款。近期时长和累计时长分两行展示。

![近两周玩过 25 款游戏，首款下方的 24 款排成四列](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/recent-25.jpg)

</details>

<details>
<summary>查看愿望单</summary>

`#steam愿望单` 按加入时间从新到旧展示游戏，卡片配色取自各自的封面。有特惠时，节省金额最多的一款单独显示在顶部，其余游戏按上表自动选列。没有折扣时直接展示封面墙。

愿望单沿用库存的展示上限。发送 `#steam设置隐藏6` 后，最多展示最近加入的 6 款，特惠主图也算 1 款。价格和优惠金额只统计展示范围内有报价的游戏，免费和暂无报价的游戏会单独标注。

![愿望单中的 6 款游戏及折后总价](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/wishlist.jpg)

</details>

<a name="achievement"></a>

### 成就和统计

| 指令示例 | 图片内容 |
| --- | --- |
| `#steam成就2001120` | 个人完成度、最稀有的已解锁成就和待解锁清单。Steam 提供解锁时间时会显示在卡片上。完成度达到 80% 时优先展示待解锁项 |
| `#steam成就统计2001120` | 按全球解锁率降序排列，紫色标记低于 5% 的成就，无需绑定账号 |
| `#steam统计105600` | 游戏提供的个人统计值。《泰拉瑞亚》的渔夫任务按各自的成就目标显示进度 |

把示例中的数字换成游戏的 AppID。个人查询可在 AppID 后加空格和好友码。不同游戏公开的统计项目不同，全球解锁率暂时不可用时仍可查看个人进度。

每张图共用 `#steam设置隐藏` 指定的展示上限，汇总按全部数据计算。条目较多时自动缩短说明、增加列数，最多六列。个人进度每次重新查询，全球解锁率最多缓存 30 分钟。

<a name="store"></a>

### 搜索和游戏详情

`#steam搜索 艾尔登法环` 按 Steam 返回的顺序列出结果，游戏名与关键词完全匹配时放大展示。每项都标明类型和 AppID，DLC 还会列出所需本体。搜索和库存共用展示上限，主图也算一项。

发送 `#steam游戏详情 1245620` 或游戏的 Steam 商店链接，可以查看价格、评测、游戏截图、支持平台和简体中文支持情况。下图中的价格、折扣和评测数据仅供演示。

| 搜索结果 | 游戏详情 |
| --- | --- |
| ![艾尔登法环搜索结果，包含两款游戏和三款 DLC](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/store-search.jpg) | ![艾尔登法环的特惠、评测、截图及发行信息](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/store-detail.jpg) |

<a name="discounts"></a>

### 商店特惠

发送 `#steam特惠` 可在一张图中依次查看热销、优惠、即将推出和新品。优惠区先展示热销区没出现过的游戏，再展示两区都有的游戏，两组各自按折扣从高到低排列。优惠截止时间相同时会统一标在分区标题右侧。

单独查询时保留各分区的主图。每个分区分别应用 `#steam设置隐藏` 设置的展示上限，主图也计入展示数量。

| 单独查看 | 图片内容 |
| --- | --- |
| `#steam热销` | 按商店推荐顺序排列，显示游戏简介、类型和好评率 |
| `#steam优惠` | 按折扣从高到低排列，显示原价、现价和优惠截止时间 |
| `#steam即将推出` | 按发售时间分组，显示倒计时和已公布的预购价 |
| `#steam新品` | 顶部展示最近上架的两款，其余按上架时间排列 |

价格按配置的商店地区显示，时间使用北京时间。`#steam热销排行` 和 `#steam新品排行` 仍单独查询周榜和月榜。

<a name="charts"></a>

### 排行榜

| 指令 | 展示内容 |
| --- | --- |
| `#steam热玩排行`、`#steam每日热玩排行` | 当前在线人数与峰值，或当日峰值与排名变化 |
| `#steam热销排行`、`#steam上周热销排行` | 本周或上周的排名变化和已结算的连榜周数 |
| `#steam热门新品排行`、`#steam新品排行 2026-11` | 最近三个有数据的月份，或指定月份的新品、评测和发行日期 |
| `#steam年度排行`、`#steam年度畅销排行 2025` | 默认查询年度热玩。可选畅销、新品、热玩、VR、Deck、控制器、试用版或 DLC |

热玩和热销榜的第一名居中。年度榜按铂金、黄金、白银、青铜分组，同档不分先后。未指定年份时优先查当年，该分类尚无数据时回退到上一年。指定年月时只查对应时段。

`#steam设置隐藏99` 将每张图的展示上限设为 99 款。多月新品榜在各月间分配名额，年度榜优先展示高奖级。价格按当前配置的商店地区显示，历史榜单也使用查询时的价格。

<a name="group"></a>

### 群友查询

下面两张图展示同一组 16 位群友。`#steam群友在玩什么` 把玩同一款游戏的人排在一起，人数多的游戏排在前面。`#steam群友状态` 按状态分组，方便对照群昵称和 Steam 名称。两条指令都将查到的账号放在一张图里，图片过长时会等比缩小。

| `#steam群友在玩什么` | `#steam群友状态` |
| --- | --- |
| ![8 位群友正在玩 4 款游戏，其余群友列在下方](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-playing.jpg) | ![16 位群友按游戏中、在线、离开和离线分组](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-status.jpg) |

<details>
<summary>查看无人游玩、单款游戏和多款游戏的布局</summary>

只有一款游戏时，封面会铺满整行。多人同玩的游戏保留大卡片，同一款游戏的玩家始终列在一起。游戏超过 6 款时，单人游戏按剩余款数自动选列。同玩名单和「未在游戏中」的名单分别按人数排版，每行最多 6 人。

| 暂无人游玩 | 3 人同玩一款游戏 |
| --- | --- |
| ![无人游玩时仍可查看群友状态](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-idle.jpg) | ![星露谷物语横幅展示三位玩家](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-banner.jpg) |
| **11 款游戏，两款多人同玩** | **16 人各玩一款游戏** |
| ![两张多人游戏大卡片下方是三列单人游戏](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-three-columns.jpg) | ![16 款游戏自动排成三列封面墙](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-compact.jpg) |

</details>

<details>
<summary>对比 4 人、30 人和 48 人的群友查询</summary>

群友状态不超过 4 人时，每人独占一行。人数较多时，各分区分别按人数选列。每行达到 4 人时，游戏、状态或离线时间单独放在头像和昵称下方。单个分区达到 50 人时排六列。

| 4 人，单列 | 30 人，分区排版 |
| --- | --- |
| ![4 位群友的状态和游戏信息单列展示](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-small.jpg) | ![30 位群友的状态，游戏中和离线名单各排三列](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-large.jpg) |

下面是同一组 48 位群友。左图把 40 位「未在游戏中」的群友排成五列，右图中正在玩的 8 人排三列，在线与离开的 4 人排两列，离线的 36 人排五列。

| 群友在玩什么 | 群友状态 |
| --- | --- |
| ![8 人正在玩 4 款游戏，另 40 人在同一张图内排成五列](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-games-48.jpg) | ![48 位群友按正在玩、在线与离开、已离线分区自适应排版](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-states-48.jpg) |

</details>

<details>
<summary>查看群统计的六个累计榜单</summary>

`#steam群统计` 按游玩次数和时长分别列出本群的游戏与群友，另有群友上线次数和在线时长两个榜单。每榜首名单独展示，时长以小时为单位。下图使用模拟记录，每榜展示前 10 名。

![群统计示例，包含游戏和群友的游玩次数、时长及群友上线次数、在线时长](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/group-stats.jpg)

</details>

<a name="activity"></a>

### 游玩和状态推送

在群里发送 `#steam开启游玩推送` 或 `#steam开启状态推送`。两项都开启时，同一次检测到的游戏和上下线变化会合并到一张卡片上。

| 开始游戏，显示开始时间 | 结束游戏，显示本次时长 |
| --- | --- |
| ![阿橘上线并开始玩星露谷物语](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-start.jpg) | ![山茶结束赛博朋克 2077 并离线](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-end.jpg) |

<details>
<summary>查看切换游戏和多人动态</summary>

直接换游戏时，卡片会同时显示前后两款游戏的名称。

![白夜从空洞骑士切换到艾尔登法环](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-switch.jpg)

多位群友同时有动态时，每张图最多显示 12 人。同时开始玩同一款游戏的群友共用一张封面。

![6 位群友的动态，其中两人同时开始玩双人成行](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-group.jpg)

只有上下线变化时，卡片会列出每个人此前离线或本次在线的时长。

![4 位群友的上下线状态和时长](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-states.jpg)

</details>

<details>
<summary>查看单人上下线推送的四种场景</summary>

单人推送按上线时间选择场景。上线时猫咪抬爪打招呼，离线时它会趴下小睡，两次推送共用同一幅日景。头像圆环、右下角圆点和状态标签颜色一致。

| 场景 | 上线时显示此前离线时长 | 离线时显示本次在线时长 |
| --- | --- | --- |
| 草地 | ![草地上线通知，猫咪抬爪打招呼](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-meadow-online.jpg) | ![草地离线通知，猫咪趴下小睡](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-meadow-offline.jpg) |
| 森林 | ![森林上线通知，猫咪抬爪打招呼](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-forest-online.jpg) | ![森林离线通知，猫咪趴下小睡](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-forest-offline.jpg) |
| 雪地 | ![雪地上线通知，猫咪抬爪打招呼](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-snow-online.jpg) | ![雪地离线通知，猫咪趴下小睡](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-snow-offline.jpg) |
| 海滩 | ![海滩上线通知，猫咪抬爪打招呼](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-beach-online.jpg) | ![海滩离线通知，猫咪趴下小睡](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-beach-offline.jpg) |

</details>

<a name="notifications"></a>

### 新增和降价推送

这四类推送默认关闭。个人库存、愿望单和降价推送在 `config/config/push.yaml` 中设置。权限为 `1` 时订阅需要扫码登录，设为 `2` 时所有用户均可订阅。家庭库存由 `steam-auth` 管理，主人发送 `#steam设置家庭库存推送开启` 后，已登录用户可在群里订阅。

| `#steam开启库存推送` | `#steam开启愿望单推送` |
| --- | --- |
| ![个人库存新增的 3 款游戏](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-inventory.jpg) | ![白夜把空洞骑士加入愿望单的时间](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-wishlist.jpg) |

<details>
<summary>查看家庭库存来源和游戏降价详情</summary>

`#steam开启家庭库存推送` 会列出新增游戏、提供共享的家庭成员和入库时间。

![家庭库存新增的 3 款游戏及各自的来源和时间](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-family.jpg)

按 AppID 订阅降价提醒。例如，分别发送 `#steam添加降价推送 1245620` 和 `#steam添加降价推送 367520` 订阅下图中的两款游戏。每张图最多显示 8 款游戏，列出原价、现价、折扣和优惠结束时间。

![艾尔登法环和空洞骑士的模拟降价通知](https://raw.githubusercontent.com/XasYer/steam-plugin/docs/docs/previews/push-sale.jpg)

</details>

## 联系方式

- QQ 群: [741577559](http://qm.qq.com/cgi-bin/qm/qr?_wv=1027&k=IvPaOVo_p-6n--FaLm1v39ML9EZaBRCm&authKey=YPs0p%2FRh8MGPQrWZgn99fk4kGB5PtRAoOYIUqK71FBsBYCDdekxCEHFFHnznpYA1&noverify=0&group_code=741577559)

## 使用cloudflare搭建反代 (连接不上steam情况下的备选)

1. 需要`cloudflare账号`, 以及在`cf托管的域名`, 自行查看对应教程
2. 打开cf主页左侧的`Workers 和 Pages`, 点击`创建`, 然后点击`创建 Worker`
3. 名字随意, 可参考`steam` 然后点击`部署` 再点击`编辑代码`
4. 复制以下代码到编辑器, `覆盖`原内容, 然后点击`部署`, 出现`版本已保存`即可
   ```js
   export default {
     async fetch(request) {
       const url = new URL(request.url);
       const path = decodeURIComponent(url.pathname.replace("/", ""));
       if (!path || !path.startsWith("http")) {
         return new Response("Ciallo～(∠・ω< )⌒☆");
       }
       const target = new URL(path);
       url.hostname = path.replace(/https?:\/\//, "");
       url.protocol = target.protocol;
       url.pathname = target.pathname;
       return await fetch(new Request(url, request));
     },
   };
   ```
5. 依次点击`左上角第3步填写的名字`, `设置`, `域和路由`右边的`添加`, `自定义域`, 然后填入你想设置的二级或多级域名, 比如`steam.example.com`, 然后点`添加域`, 要改成自己的在cf托管的域名
6. 测试(可选): 浏览器访问`https://steam.example.com/https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/`, `steam.example.com`替换成第5步设置的域名, 如果能看到`servertime`字段, 说明配置成功
7. 对你的Bot发送`#steam设置通用反代https://steam.example.com/{{url}}`, 域名替换成第5步设置的域名

### 注意事项

1. cloudflare的workers免费账户的每天请求数量限制10w次(一个账号所有的workers请求总量)
2. 2024年12月03日 cloudflare 更新[服务条款 2.2.1](https://www.cloudflare.com/zh-cn/terms/) **禁止使用服务提供虚拟专用网络或其他类似的代理服务** 若任使用请知晓可能出现的风险, 包括但不限于: **暂停或终止您对cloudflare服务的使用或访问** 等等。

## 贡献者

> 🌟 星光闪烁，你们的智慧如同璀璨的夜空。感谢所有为 **steam-plugin** 做出贡献的人！

<a href="https://github.com/XasYer/steam-plugin/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=XasYer/steam-plugin" />
</a>

![Alt](https://repobeats.axiom.co/api/embed/aafe6a6a7a72df285ae3965974546314c467db8d.svg "Repobeats analytics image")

## 其他

如果觉得此插件对你有帮助的话,可以点一个 star,你的支持就是不断更新的动力~
