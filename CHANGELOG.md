# Changelog

## [1.14.0](https://github.com/XasYer/steam-plugin/compare/v1.13.3...v1.14.0) (2027-01-02)


### Features

* 将 Steam 网页登录及授权功能迁移至可选 DLC ([5025312](https://github.com/XasYer/steam-plugin/commit/50253129b1ae3a57f9cee8571ea1c3147a12f1fa))
* 支持 DLC 按界面替换内置图片主题并在渲染失败时回退 ([908ba9c](https://github.com/XasYer/steam-plugin/commit/908ba9c72ea2ad9ceb5412de6c2404719005fced))
* 支持 DLC 服务扩展和指令拦截，移除 Redis 依赖 ([b1da4dc](https://github.com/XasYer/steam-plugin/commit/b1da4dc2662c723a950368cd96b38181621af18f))
* 支持跨 DLC 主题覆盖和页面公开字段控制 ([c1ccb06](https://github.com/XasYer/steam-plugin/commit/c1ccb063ba871ca80d2418c08473117d04648d7b))
* 新增 DLC 扩展系统，支持安装更新、热重载和依赖管理 ([4d73cef](https://github.com/XasYer/steam-plugin/commit/4d73cefd7a883df2198cf7c7000c038f86b3d413))


### Bug Fixes

* 加强指令权限与敏感信息保护，完善异常处理和配置写入 ([02949b3](https://github.com/XasYer/steam-plugin/commit/02949b32030ae4053a975c5b70ab5ac007f9bb1e))
* 区分 DLC 本地领先与分支分叉，避免误报更新失败 ([9aa0a45](https://github.com/XasYer/steam-plugin/commit/9aa0a45e688b6f245d18a97ea66fc9882b5d58b2))
* 统一三类订阅的事务写入以避免重复记录并修正降价退订计数 ([8b90f1f](https://github.com/XasYer/steam-plugin/commit/8b90f1f5add85c3bb1c50f884bfeffc41744faef))
* 解决 SQLite 写锁超时和游戏表首次写入失败 ([e700951](https://github.com/XasYer/steam-plugin/commit/e700951e2d2a152dd9d2545adc266a27112c26e6))


### Performance Improvements

* 为 Steam 上下线推送增加四组昼夜像素场景，优化状态标签并修复头像黑边 ([8f5dfb3](https://github.com/XasYer/steam-plugin/commit/8f5dfb31cd9127561833444e9ca89938dd3b8b1e))
* 为 Steam 游玩和上下线推送增加状态防抖、异常抖动检测和按群节流 ([b985357](https://github.com/XasYer/steam-plugin/commit/b9853572835a0a5cc5fed05a9f3291815f5386bb))
* 为单人上下线通知统一猫咪手册日景和状态标识 ([62a7e83](https://github.com/XasYer/steam-plugin/commit/62a7e83eee70f4f458cb30968d7f64579dcd2c90))
* 为探索队列加入手册序号标签和自适应浅色卡片 ([ce8de3c](https://github.com/XasYer/steam-plugin/commit/ce8de3c8cbe6f8c814680134efe62e8dfc9afdf3))
* 为游戏详情加入猫咪手册封面、并排价格评测与本体提示 ([abac448](https://github.com/XasYer/steam-plugin/commit/abac4481d9e0d26c67b3fa51ba71e8bb575fd85b))
* 为礼包与捆绑包统一猫咪手册封面和价格栏 ([a3c211c](https://github.com/XasYer/steam-plugin/commit/a3c211c8902716a89b17d2a91a4586c923713efa))
* 以手册色签和浅色封面展示双影奇境存档进度 ([5aa1cec](https://github.com/XasYer/steam-plugin/commit/5aa1cecdbcea7ff03416d23efb967f9ef9435238))
* 以猫咪手册双色图表对照两日 API 调用量 ([5a4b5fe](https://github.com/XasYer/steam-plugin/commit/5a4b5fe5d165ec5d5e415e0f669323cf80f64c92))
* 以猫咪手册展示最近游玩分布并按行适配长标题 ([8f3c497](https://github.com/XasYer/steam-plugin/commit/8f3c497bdd6e72ad85800f13ae3f33d477a9a262))
* 以猫咪手册搜索栏和取色卡片突出同名游戏与本体信息 ([51f6978](https://github.com/XasYer/steam-plugin/commit/51f69783e9208c055493ef1e9537bfa52d4ba90b))
* 优化 DLC 依赖自动安装、按需更新与失败回退 ([d66e28f](https://github.com/XasYer/steam-plugin/commit/d66e28f7333451bf6230e3b593d8ad503a88c05a))
* 优化 Steam 成就与游戏统计的双引擎渲染和数据缓存 ([5ecf78d](https://github.com/XasYer/steam-plugin/commit/5ecf78d5ff6d89e69fdc53407329130cf947be59))
* 优化 Steam 搜索、愿望单和成就查询并合并购物车商品请求 ([d62d4ef](https://github.com/XasYer/steam-plugin/commit/d62d4efb5f2bfa4474cd44799d83c2163e7232ac))
* 优化 Steam 搜索与游戏详情图片渲染，支持 Puppeteer 和 Canvas ([877cad5](https://github.com/XasYer/steam-plugin/commit/877cad5a55586ffb88f686ab9ea40539da244015))
* 优化 Steam 特惠总览与分区排序，支持 Puppeteer 和 Canvas 独立主题渲染 ([51b6418](https://github.com/XasYer/steam-plugin/commit/51b64189371af88c644672766612a2362f44656e))
* 优化 Steam 礼包和捆绑包详情，分开展示组合价与单品价格 ([399d568](https://github.com/XasYer/steam-plugin/commit/399d5682809d8a3a64fa0a3de23a4ec24fec1941))
* 优化四类排行榜双引擎渲染并接入 Steam 新品和年度榜接口 ([ab6ac16](https://github.com/XasYer/steam-plugin/commit/ab6ac162af282f2e49a277e2ccd8a42c754ed5bd))
* 优化图片缓存、渲染降级与推送稳定性 ([cb9d155](https://github.com/XasYer/steam-plugin/commit/cb9d15526a24acc53183c8efc642ec312f893282))
* 优化多 Key 负载均衡、全局并发调度与代理故障切换 ([9fe655c](https://github.com/XasYer/steam-plugin/commit/9fe655c24902f1f620f241fe29c7000d50915400))
* 优化实时在线人数卡片，保留零在线和文字回退 ([4041722](https://github.com/XasYer/steam-plugin/commit/4041722453f791769e4a9d0b40b29fc72880ed32))
* 优化库存、最近游玩和群友图片的自适应排版，支持同时展示 QQ 和 Steam 昵称 ([6f09e81](https://github.com/XasYer/steam-plugin/commit/6f09e81d0507367897be47c58e2c7aa80930e296))
* 优化库存封面墙渲染和 Canvas 图片并发加载 ([3bcf8b9](https://github.com/XasYer/steam-plugin/commit/3bcf8b98ba6446ae38e3f980a76fee2a7d46a6b7))
* 优化库存海报拼贴布局，支持 Canvas 并补齐缺失封面的游戏 ([712b821](https://github.com/XasYer/steam-plugin/commit/712b82152bec5aef0c234eb5a774f48d82c8ebca))
* 优化愿望单特惠主图和自适应封面墙，支持 Puppeteer 与 Canvas ([aa3f852](https://github.com/XasYer/steam-plugin/commit/aa3f8525cee474958abdd34494f0ecff1b7d9efe))
* 优化探索队列封面墙，按账号地区展示价格与中文标签 ([3c94ea4](https://github.com/XasYer/steam-plugin/commit/3c94ea44fde4264df402405adf1616e8430394d7))
* 优化探索队列长标题换行，按可用宽度显示完整标签 ([75f5f6d](https://github.com/XasYer/steam-plugin/commit/75f5f6d0500ae32cdaf4262e6bb2af31e5737841))
* 优化推送任务调度、状态缓存和游玩统计 ([e60eb3f](https://github.com/XasYer/steam-plugin/commit/e60eb3fd30e3b73e8f9dbc2a52d68264fded4f18))
* 优化数据库事务、SQLite 并发性能与游戏信息缓存 ([16d73a2](https://github.com/XasYer/steam-plugin/commit/16d73a2dda67c1e85625cef3c10ceae3c1bc0813))
* 优化本群推送列表，合并重复账号并独立展示家庭库存订阅 ([6dc5d18](https://github.com/XasYer/steam-plugin/commit/6dc5d1829fe6ca5ebcbb0ab1c26a485eab5b768a))
* 优化绑定账号列表，置顶当前账号并按群权限展示推送状态 ([0c94b7b](https://github.com/XasYer/steam-plugin/commit/0c94b7b1339615d25913a587ec9c9e1f91bebefd))
* 优化群友在玩什么和群友状态的图片渲染，支持自适应排版和自动分页 ([73aa8e4](https://github.com/XasYer/steam-plugin/commit/73aa8e4a47fcf0a9ddefa2228ac649f4931dba99))
* 优化群统计双引擎渲染与群友资料查询，支持日夜主题 ([9f5757e](https://github.com/XasYer/steam-plugin/commit/9f5757e2758babe4e5b749fe6801cbdcace48022))
* 优化设置面板与当前值提示，隔离敏感配置并支持 DLC 分组 ([3e24d85](https://github.com/XasYer/steam-plugin/commit/3e24d85689010c1d02cd81386292ccd5cf3da092))
* 优化购物车商品明细与小计展示，分开查询礼包和捆绑包 ([1c98440](https://github.com/XasYer/steam-plugin/commit/1c98440c9bb4ef6f9a47d3822a7b8e38d82d2214))
* 优化配置文件合并，保留用户设置并同步新版配置项和注释 ([761d61b](https://github.com/XasYer/steam-plugin/commit/761d61bd244682bb236557e2781fc0e181d0c3c2))
* 优化随机推荐游戏横幅与候选封面墙，区分累计和近两周时长 ([431c642](https://github.com/XasYer/steam-plugin/commit/431c642c444ae2ccc8e502cbc9f520ae368e690f))
* 固定猫咪手册的奶油纸底，移除按时间切换的夜间样式 ([a1e92d2](https://github.com/XasYer/steam-plugin/commit/a1e92d2d361ae01eba766e81f680ae553b20b8c1))
* 在 README 中补充玩家名片、库存、群友查询和推送的示例图及指令说明 ([ebdaea0](https://github.com/XasYer/steam-plugin/commit/ebdaea01eab5d76f977f8f37a8b32ce8fffb8b79))
* 在默认玩家名片上根据在线状态展示草地猫咪 ([8813292](https://github.com/XasYer/steam-plugin/commit/8813292ce9ac18710100b05ce55e9ff99a7b9a6b))
* 将 README 预览图移至 dev 分支，精简插件安装目录 ([5abd168](https://github.com/XasYer/steam-plugin/commit/5abd168a453a8f8e6e4efc237ee04299c75a0ace))
* 将个人库存、家庭共享和愿望单新增推送改成猫咪封面墙 ([b15678b](https://github.com/XasYer/steam-plugin/commit/b15678b538f4a08c5cba21908992d4752c988d90))
* 将设置页改为猫咪手册分区，压缩长列表并突出当前设置 ([9419a18](https://github.com/XasYer/steam-plugin/commit/9419a180d66162c093f4574955e0dc35b4f6e2f4))
* 把群统计六榜统一为全天猫咪手册并更新示例 ([97c6d8c](https://github.com/XasYer/steam-plugin/commit/97c6d8c45f217102bf98c482501341c455a4246e))
* 按安装状态自适应排列客户端游戏，增加下载进度和可用空间 ([2c78c30](https://github.com/XasYer/steam-plugin/commit/2c78c302a18bbdb55bc9ba9d1209426ed8ca9df7))
* 按猫咪手册分期展示版本记录和变更类型 ([560f155](https://github.com/XasYer/steam-plugin/commit/560f155daf6fe67f6e03d41a63e1054f068aa6e3))
* 按猫咪手册样式呈现评测摘要与玩家推荐标签 ([b9b70cf](https://github.com/XasYer/steam-plugin/commit/b9b70cf6ea53e7cb31218fd1ace4aec49b0f1f4b))
* 提取帮助图的猫咪横幅、日夜纸色、分区标签和页脚水印 ([6cb458f](https://github.com/XasYer/steam-plugin/commit/6cb458fc2a72471ea5280e9a87975ebf0982bcc2))
* 更新版本记录时间线，支持双引擎读取本地更新日志 ([fa8f36f](https://github.com/XasYer/steam-plugin/commit/fa8f36fa5601c3920a63b1abe241e5da76451598))
* 消除猫咪手册在 Canvas 非整数缩放下的边缘黑线 ([b7429aa](https://github.com/XasYer/steam-plugin/commit/b7429aae96ee60056b58290405a1a8b65093d821))
* 用 Steam 结构化评测绘制热门和最新评论，支持双引擎与剧透遮挡 ([c75f918](https://github.com/XasYer/steam-plugin/commit/c75f91861ccb4b7886d5be38d0aabfee95a58742))
* 用二分查找裁切 Canvas 长文本，保留完整组合表情 ([07a5840](https://github.com/XasYer/steam-plugin/commit/07a58404fcb23f0484abec35c4a17170438bc486))
* 用双日对照图展示接口调用统计，分批读取并合并重复记录 ([57c6ddb](https://github.com/XasYer/steam-plugin/commit/57c6ddbbc419bc2db992cb849757032b28cc1646))
* 用招手和小憩的猫咪替换上下线推送中的像素史莱姆 ([bbbe78f](https://github.com/XasYer/steam-plugin/commit/bbbe78f7697253ae1b1d9303e3470b915a2055c9))
* 用猫咪手册分区展示购物车小计与商品明细 ([1639628](https://github.com/XasYer/steam-plugin/commit/16396288a073f2be702f06dd6ef0b51e5d427da2))
* 用猫咪手册区分个人与家庭订阅，统一群推送列表水印 ([3593841](https://github.com/XasYer/steam-plugin/commit/359384168c1b7cb9d5bacff142b083c3e4124578))
* 用猫咪手册和封面取色展示单人游玩与游戏切换 ([ad6e34d](https://github.com/XasYer/steam-plugin/commit/ad6e34d7231cd879b5da2275f41a4cb934d0059c))
* 用猫咪手册和封面浅色取色重排随机推荐 ([14269e6](https://github.com/XasYer/steam-plugin/commit/14269e6af27aa9b2a731c5a07e57eb3cc8b942d5))
* 用猫咪手册封面和同玩名单展示群友在玩什么 ([82bc6a3](https://github.com/XasYer/steam-plugin/commit/82bc6a3b413490c843b47a84225a74f8d83d16a5))
* 用猫咪手册紧凑卡展示实时在线人数和查询时间 ([59216e5](https://github.com/XasYer/steam-plugin/commit/59216e584232d0d31059bd6c20ac609328985ea5))
* 用猫咪手册色签区分客户端游戏状态和下载进度 ([493aeed](https://github.com/XasYer/steam-plugin/commit/493aeed7d1a372838d399812fdbc86d0dbc096c6))
* 用猫咪手册色签和状态环重排群友状态与离线时间 ([f5c8e7d](https://github.com/XasYer/steam-plugin/commit/f5c8e7d31c16c8e6569c4827d5544c988f0bc5d7))
* 用猫咪手册装裱库存海报并统一缺图占位 ([c29abb2](https://github.com/XasYer/steam-plugin/commit/c29abb238ad989b6686dae8fae1ab98f7b4695e8))
* 用猫咪手册重排 Steam 帮助并按权限合并同类指令 ([4bccdf0](https://github.com/XasYer/steam-plugin/commit/4bccdf084016e1069756b7f278fe6333d5b3c0fc))
* 用自适应特惠封面墙展示本群降价订阅，保留缺失报价的游戏 ([781e7d7](https://github.com/XasYer/steam-plugin/commit/781e7d7a5e6c5c8c8f894d1450125e0b014ece20))
* 用蓝色订阅标签和醒目截止时间区分降价推送列表 ([4048a8d](https://github.com/XasYer/steam-plugin/commit/4048a8d3830a7032e26b817893be4aadccd1284f))
* 移除已迁至 steam-auth 的双影奇境图片及废弃主题资源 ([284ff89](https://github.com/XasYer/steam-plugin/commit/284ff8969261ff99d351ed0449e01732af076eac))
* 精简 Steam 状态查询，仅保留 Canvas 名片模式 ([37a82de](https://github.com/XasYer/steam-plugin/commit/37a82de5969fcfd5050db23eaa45d91dfd7a775f))
* 统一 DLC 通用列表双引擎排版，合并游戏资料查询 ([1c8f16d](https://github.com/XasYer/steam-plugin/commit/1c8f16db3994d795480b6bf36390f702d315e73b))
* 统一 Steam 推送图片渲染，按场景自动排版并使用 OKLCH 自适应配色 ([b6793e5](https://github.com/XasYer/steam-plugin/commit/b6793e5be5f5d42e278e753c65e053b94443a1d6))
* 统一 Steam 推送状态查询并在玩家名片展示游戏活动 ([d598781](https://github.com/XasYer/steam-plugin/commit/d5987812caa36c808eab969914e3b715e5b9935f))
* 统一个人、家庭和私密库存的猫咪手册封面墙 ([cb9bc06](https://github.com/XasYer/steam-plugin/commit/cb9bc06130cd37d600b85345f04bd81695f3e8c9))
* 统一使用 Canvas 渲染 Steam 状态名片并精简 GIF 合成流程 ([efcf3ba](https://github.com/XasYer/steam-plugin/commit/efcf3ba0306c3adde152335804ce5d25a3c2ae35))
* 统一愿望单特惠主图和猫咪手册卡片并预留价格宽度 ([3038f35](https://github.com/XasYer/steam-plugin/commit/3038f3506ab8eddb4207213cd24d6c70d96776b9))
* 统一成就与统计手册并区分待解锁和未知解锁率 ([78b184c](https://github.com/XasYer/steam-plugin/commit/78b184cf7b8d006fee321b28e0f88cb0d59c9aa0))
* 统一热玩、热销、新品与年度榜的手册领奖台和分档名单 ([9b38895](https://github.com/XasYer/steam-plugin/commit/9b38895d4cfedb3c2a629d61309e9d4e307f336f))
* 统一特惠总览与分区的猫咪手册色签、好评环和发售时间轴 ([7a7f4ac](https://github.com/XasYer/steam-plugin/commit/7a7f4acab1bc618fa1250686d92f56cff2bb514d))
* 统一玩家名片与动态背景的猫咪手册布局和主页二维码 ([87718ce](https://github.com/XasYer/steam-plugin/commit/87718ce0f0a1e3b9d28bb031b97bb08c3fcabf3a))
* 统一绑定账号的猫咪手册样式，置顶当前账号并保留原序号 ([fa7b8bd](https://github.com/XasYer/steam-plugin/commit/fa7b8bd17cc374f4cbbcc6c02a9c81f3fe68b7c5))
* 统一群友游玩与上下线推送的猫咪手册布局 ([a89f321](https://github.com/XasYer/steam-plugin/commit/a89f3214c296e3ea511cf7651703945e901cd197))
* 统一通用图文列表与纯文字卡片的猫咪手册排版 ([442f260](https://github.com/XasYer/steam-plugin/commit/442f260e8ce3f812f3eed2e494466b294e1803cf))
* 获取群成员信息时不再强制刷新，兼容直接返回昵称的群成员和好友对象 ([c5aa5a0](https://github.com/XasYer/steam-plugin/commit/c5aa5a0b1800d56325f4766c96815d470f893072))
* 让降价推送沿用猫咪封面与愿望单价格栏并统一双端渲染 ([ccead6f](https://github.com/XasYer/steam-plugin/commit/ccead6f298dafe4d780e38122e923b365a8fcedb))
* 重排双影奇境云存档，展示章节、支线进度和成就明细 ([a155d76](https://github.com/XasYer/steam-plugin/commit/a155d7688a4b2f88f28acdb53f47b2bd2b336853))
* 重排日夜帮助菜单，按权限和 DLC 状态展示可用指令 ([2ff6a49](https://github.com/XasYer/steam-plugin/commit/2ff6a49cb21eeaa390ee6ae0638f64adffc7f774))
* 限定缺图时 Steam 标志的尺寸，避免超出封面和头像区域 ([b6ba077](https://github.com/XasYer/steam-plugin/commit/b6ba07752f3aeecf8e757b2b3a16f7935908ef28))

## [1.13.3](https://github.com/XasYer/steam-plugin/compare/v1.13.2...v1.13.3) (2026-12-24)


### Bug Fixes

* 优化喵崽推送 ([48adf43](https://github.com/XasYer/steam-plugin/commit/48adf43afdad600e952e53b798f39920f55446d8))
* 年度回顾分享图片以往年份获取失败,固定使用方格式 ([5e20ba3](https://github.com/XasYer/steam-plugin/commit/5e20ba35e9fbcc8b4396968080c43808c1e1f30a))


### Performance Improvements

* 优化退群用户推送处理，支持自动和手动清理本群推送记录 ([6634295](https://github.com/XasYer/steam-plugin/commit/66342950c61f945456c8511fd2441e763ac073b0))
* 先禁用扫码登录 ([b3c6bc1](https://github.com/XasYer/steam-plugin/commit/b3c6bc1de577e8dfe40b688408a30eccbcb203a0))
* 可选steam库存发送的模版 ([3d8c301](https://github.com/XasYer/steam-plugin/commit/3d8c3013f9ed64e06dc838a065df0aa210a27528))
* 库存增加玩过的免费游戏 ([b61f531](https://github.com/XasYer/steam-plugin/commit/b61f53104b92a925dfc236082a37ab4fc18bc741))

## [1.13.2](https://github.com/XasYer/steam-plugin/compare/v1.13.1...v1.13.2) (2025-10-07)


### Bug Fixes

* 高度自适应 ([9a127bc](https://github.com/XasYer/steam-plugin/commit/9a127bc262b1184635a8415aa0a40acdb2c17a00))
* 高度自适应 ([04a0c8e](https://github.com/XasYer/steam-plugin/commit/04a0c8ea14662371ca69eb884bb0ce59796c193b))

## [1.13.1](https://github.com/XasYer/steam-plugin/compare/v1.13.0...v1.13.1) (2025-07-27)


### Bug Fixes

* header先不使用缓存 ([67d4049](https://github.com/XasYer/steam-plugin/commit/67d40493d15443166d7cb8eb27a9fdbb2eae004a))
* 部分图片加载失败 ([bda0865](https://github.com/XasYer/steam-plugin/commit/bda08653e8b314d71151f2dc390006d0b6e84fc4))


### Performance Improvements

* steamdbdev ([7b3459d](https://github.com/XasYer/steam-plugin/commit/7b3459d820c14d4edbfdedf0ade11e91a45c0664))

## [1.13.0](https://github.com/XasYer/steam-plugin/compare/v1.12.0...v1.13.0) (2025-06-01)


### Features

* 降价推送 ([89e9745](https://github.com/XasYer/steam-plugin/commit/89e9745cee1003c2c881d4ec067cf0aef4a9ac9d))


### Bug Fixes

* steam特惠 ([821df19](https://github.com/XasYer/steam-plugin/commit/821df19a85f55a08cea6019b70489e1185d58683))
* 解除绑定失败 ([cab6d1b](https://github.com/XasYer/steam-plugin/commit/cab6d1b96384d7ddf264407c8a4694553582ab0f))

## [1.12.0](https://github.com/XasYer/steam-plugin/compare/v1.11.1...v1.12.0) (2025-04-14)


### Features

* steam双影奇境数据 ([93e540e](https://github.com/XasYer/steam-plugin/commit/93e540e897ab15ac316ac2f1aab952033ac03b62))


### Bug Fixes

* 成就统计 ([97d0492](https://github.com/XasYer/steam-plugin/commit/97d0492aab5c2d122f2e0d314c6970a68d6199fc))
* 搜索没有header ([6dd4a67](https://github.com/XasYer/steam-plugin/commit/6dd4a67afe500eeb77d8e7b932b464913329d9e8))
* 模式3 ([3f80e08](https://github.com/XasYer/steam-plugin/commit/3f80e08de3e5bd42584fa20be0f90f1609686423))


### Performance Improvements

* 优化图片展示appid ([ab46a52](https://github.com/XasYer/steam-plugin/commit/ab46a5222c9fa275a6fb16665c61be7bee5f8f9d))
* 最近游玩显示中文游戏名 ([99e0c5d](https://github.com/XasYer/steam-plugin/commit/99e0c5dcff33dbe83f1f8456bac03ef49f68dec3))
* 发售时间精确到秒 ([a7f9c15](https://github.com/XasYer/steam-plugin/commit/a7f9c15a40578fc182db3e16742d5e2d0f643e1a))
* 可配置默认地区代码 ([3ace5fb](https://github.com/XasYer/steam-plugin/commit/3ace5fbad2ec2c13e9650b4f6c69388bacda2feb))
* 愿望单添加总计价格 ([855138b](https://github.com/XasYer/steam-plugin/commit/855138b312f48685efc560dbe8a1ed0ee4458323))

## [1.11.1](https://github.com/XasYer/steam-plugin/compare/v1.11.0...v1.11.1) (2025-03-13)


### Bug Fixes

* 状态3游戏图片 ([3a91b4e](https://github.com/XasYer/steam-plugin/commit/3a91b4ec4f0c2eafead79d6bfc530f031633d22b))
* 还有我的事? ([00c8cf8](https://github.com/XasYer/steam-plugin/commit/00c8cf8e660dfb7387ae556a01565262591a32ed))


### Performance Improvements

* steam我的好友码 ([3082457](https://github.com/XasYer/steam-plugin/commit/30824570a34b4aac0d8d7d9886d6a81d4edecfa7))
* 优化未绑定accessToken的提示语 ([58b9686](https://github.com/XasYer/steam-plugin/commit/58b9686c1875580eb563dc7be90953d7a68a2e65))
* 修改header图片链接 ([06bef01](https://github.com/XasYer/steam-plugin/commit/06bef0182db44cc25cffc5b17c919e4ac18f61e0))

## [1.11.0](https://github.com/XasYer/steam-plugin/compare/v1.10.2...v1.11.0) (2025-03-03)


### Features

* steam消费 ([4c4b4c0](https://github.com/XasYer/steam-plugin/commit/4c4b4c0ff1f10e251a2a89f9cd217b146b8179a2))
* 可开启家庭库存增加推送 `#开启家庭库存推送` ([6b134a9](https://github.com/XasYer/steam-plugin/commit/6b134a97381493faa1f561e7c2a87afb8f0711c5))
* 库存和愿望单推送 ([6e54986](https://github.com/XasYer/steam-plugin/commit/6e549866c3ddf6b5825f7f6fd933d440e5cebe7b))
* 检测steam游戏链接发送游戏信息 ([e5d7da4](https://github.com/XasYer/steam-plugin/commit/e5d7da40e9ada982e2b81b549c0b6c1940349863))


### Bug Fixes

* #steam不显示steam名字 ([dc9945a](https://github.com/XasYer/steam-plugin/commit/dc9945ac337a257ac4f1c08299a8e506a368dd49))
* atuid ([dc2fbfa](https://github.com/XasYer/steam-plugin/commit/dc2fbfa2c1d603fabea912a2706c7a09778fe972))
* 关闭之后还会推送 ([eb2c29d](https://github.com/XasYer/steam-plugin/commit/eb2c29dc78272f5b9d1a6090827cc2af712077ab))
* 家庭库存定时任务时间错误 ([5decdc0](https://github.com/XasYer/steam-plugin/commit/5decdc0398533d9264242bd70d4028f046da7c3d))
* 没有图片 ([836de42](https://github.com/XasYer/steam-plugin/commit/836de42c6e801c01796235136d309c0aff3500d7))
* 获取家庭库存推送列表 ([f138a87](https://github.com/XasYer/steam-plugin/commit/f138a87e7674630411a500ac552d5a3e4a9a0ca3))


### Performance Improvements

* 不影响其他指令 ([cf7e28e](https://github.com/XasYer/steam-plugin/commit/cf7e28ef5c2082f38b99563af6749a4b13341312))
* 优化提示 ([cae5c51](https://github.com/XasYer/steam-plugin/commit/cae5c51fc3a8a42f5bf50241da0ab32731549630))
* 优化正则 ([26ce6ea](https://github.com/XasYer/steam-plugin/commit/26ce6ea7003d246baee2c23dbfae84bcd8fca0ba))
* 优化消费展示 ([e82b720](https://github.com/XasYer/steam-plugin/commit/e82b720e8f74b6ce287e1f25ae7cdc670485fc44))
* 家庭库存推送显示来自用户 ([ae9123e](https://github.com/XasYer/steam-plugin/commit/ae9123ece421f6e7071212e6ee2de7488f174e17))
* 来自最后一个的steam名称 ([c8424b4](https://github.com/XasYer/steam-plugin/commit/c8424b4d3ab0fb94a3a0cf3e3b2e0152a2105d34))

## [1.10.2](https://github.com/XasYer/steam-plugin/compare/v1.10.1...v1.10.2) (2025-02-05)


### Bug Fixes

* 社区反代隐私 ([2c40c66](https://github.com/XasYer/steam-plugin/commit/2c40c6675008d0ad40ed0ef8de9a6e4a64a81272))


### Performance Improvements

* canvas加载图片 ([9b8bcbc](https://github.com/XasYer/steam-plugin/commit/9b8bcbc17dada67da477655112cb7e7c17189db9))
* 更换添加和移除愿望单的接口 ([6c2001f](https://github.com/XasYer/steam-plugin/commit/6c2001fe3589232a5b215f60442094a7007b1c7f))
* 状态合成gif失败时发送静态图 ([044ff59](https://github.com/XasYer/steam-plugin/commit/044ff59f749cc72a9cf246b87248bc22cef6d67f))

## [1.10.1](https://github.com/XasYer/steam-plugin/compare/v1.10.0...v1.10.1) (2025-01-22)


### Bug Fixes

* 使用GetPlayerLinkDetails获取状态时会返回非steam游戏 ([61fe67b](https://github.com/XasYer/steam-plugin/commit/61fe67bf4fe307978c2d008ffbecd96be41289a4))


### Performance Improvements

* steam用户统计 ([cb4c0bd](https://github.com/XasYer/steam-plugin/commit/cb4c0bd9975fa50ad567e6bc11e48ab38fbb4483))

## [1.10.0](https://github.com/XasYer/steam-plugin/compare/v1.9.2...v1.10.0) (2025-01-21)


### Features

* steam探索队列 & 跳过探索队列 ([e0cf21d](https://github.com/XasYer/steam-plugin/commit/e0cf21dc1194ffbb134cb432600fffa97c833100))
* 入库免费游戏 ([f724151](https://github.com/XasYer/steam-plugin/commit/f724151900b56919a5516261729547c2042ce363))
* 家庭库存 & 客户端操作 ([382be88](https://github.com/XasYer/steam-plugin/commit/382be88251cb9ea9a972d351e01ce5e14603a80f))
* 年度畅销排行 ([aadf098](https://github.com/XasYer/steam-plugin/commit/aadf0982736d1f4f978c922ecef95f5cbb20cdea))
* 添加愿望单 & 删除愿望单 ([353b12a](https://github.com/XasYer/steam-plugin/commit/353b12a426d8f1102592f8a5e2319848416a76de))
* 私密库存 & 添加删除私密游戏 & ak操作 ([78160ab](https://github.com/XasYer/steam-plugin/commit/78160ab58206ca28b1f6c81ba85dfc0e10ff0c48))
* 购物车操作 添加 查看 删除 清空 ([6a4942a](https://github.com/XasYer/steam-plugin/commit/6a4942a704b94a8c8730a985ec1f0c9486be322a))


### Bug Fixes

* tip ([ae889b4](https://github.com/XasYer/steam-plugin/commit/ae889b41e02f7d5e9d7bc1e292546aa8f91c70bf))
* 加个参数 ([17b4d8e](https://github.com/XasYer/steam-plugin/commit/17b4d8e972efbaa1692a404c6acb4e261098a5eb))
* 忘记输出结果了 ([3327e66](https://github.com/XasYer/steam-plugin/commit/3327e66a0d828335ed283efcaaef97ccbdbcdbc8))
* 文本错误 ([1a384ef](https://github.com/XasYer/steam-plugin/commit/1a384ef5f833b5e2cf911076fae3804f2fb93772))
* 超出文本 ([66d63b4](https://github.com/XasYer/steam-plugin/commit/66d63b4541d3736569beca5a09dfe91b1a6669ca))
* 超出文本 ([b914e02](https://github.com/XasYer/steam-plugin/commit/b914e0200ca9e7787d0c36e7a7d1031245f0b9a6))


### Performance Improvements

* steam状态增加3 ([7794efa](https://github.com/XasYer/steam-plugin/commit/7794efadc11b639b5e0329e8684c55205d332d20))
* 优化入库流程 ([db11575](https://github.com/XasYer/steam-plugin/commit/db115756ebbd4437cc8d85fcc1be2a4bd6c95ea9))
* 优化喵崽推送 ([e48eada](https://github.com/XasYer/steam-plugin/commit/e48eada190db397828747bb0e191cbd629785f2d))
* 优化扫码登录 ([9e1e1fc](https://github.com/XasYer/steam-plugin/commit/9e1e1fca57260f8bc49ab3712993e76a7a028457))
* 优化插件加载速度 ([3d30807](https://github.com/XasYer/steam-plugin/commit/3d308071d21944364965cd75e73f0a2899bdaab0))
* 优化设置 ([48fbb6c](https://github.com/XasYer/steam-plugin/commit/48fbb6cac8adec9c0fed4078f99663e9a5dee54f))
* 增加帮助 ([0b312e2](https://github.com/XasYer/steam-plugin/commit/0b312e28058d0af074244c4ef1e54b24bb532fdc))

## [1.9.2](https://github.com/XasYer/steam-plugin/compare/v1.9.1...v1.9.2) (2025-01-09)


### Bug Fixes

* canvas加载图片增加超时时间 ([710d612](https://github.com/XasYer/steam-plugin/commit/710d612ea5cfcd21fcddc0802843739463af1c2b))
* 替换文本 ([168ed61](https://github.com/XasYer/steam-plugin/commit/168ed611ad76379a5df6d31e58c390bdcd58a325))


### Performance Improvements

* 优化推送流程 ([d951bc9](https://github.com/XasYer/steam-plugin/commit/d951bc98e4aceb7f8843b5c2fcb0ce867e69e820))
* 可选是否缓存游戏中文名 ([f385840](https://github.com/XasYer/steam-plugin/commit/f3858403f47de1b6960e7b45036077576ce6e0a8))
* 换一下`#steam`的接口 ([3404ca0](https://github.com/XasYer/steam-plugin/commit/3404ca033270430de3d63cf4b9819ca53bf1aafe))

## [1.9.1](https://github.com/XasYer/steam-plugin/compare/v1.9.0...v1.9.1) (2025-01-07)


### Bug Fixes

* 字体 ([4bd361c](https://github.com/XasYer/steam-plugin/commit/4bd361ce6be500101290f53144ec509c2cdb5d4e))
* 推送 & 锅巴配置 ([fb2d69c](https://github.com/XasYer/steam-plugin/commit/fb2d69c60e75824a2126a36103431a457083d354))


### Performance Improvements

* 可选使用canvas合成gif ([b10088e](https://github.com/XasYer/steam-plugin/commit/b10088e496ccca7791952b29df615c27cee443bd))

## [1.9.0](https://github.com/XasYer/steam-plugin/compare/v1.8.1...v1.9.0) (2025-01-06)


### Features

* steamapi调用统计 ([10a0941](https://github.com/XasYer/steam-plugin/commit/10a094140dd17f099669902c63c866e7d73ba77b))
* steam扫码登录获取accesstoken 暂时无用处 ([e95d058](https://github.com/XasYer/steam-plugin/commit/e95d0588d9e22b5b062a5f94c91194c2b217c5ed))
* 添加若干api可用于dev ([f03271b](https://github.com/XasYer/steam-plugin/commit/f03271ba7c5e80c8d05a037f88b23494cdce0d2c))


### Bug Fixes

* fix:  ([231a2d6](https://github.com/XasYer/steam-plugin/commit/231a2d6688c62c1cb8d5dc72285377cbeca54127))
* ... ([d9edc27](https://github.com/XasYer/steam-plugin/commit/d9edc277f95d3ce5ee4066afc4e79459b5b68ce7))
* apiKey的锅巴组件 ([410c604](https://github.com/XasYer/steam-plugin/commit/410c60462097dee95c698546d56bb21ab71305e4))
* canvas没有img时报错 ([ae3ea6a](https://github.com/XasYer/steam-plugin/commit/ae3ea6a89cdfa9cddbfaafa9bf72ea2e9a14faea))
* null ([1673774](https://github.com/XasYer/steam-plugin/commit/1673774e3106cb617fe4d088ecad9a741698fb94))
* 主动查询群友状态 ([fa3f01a](https://github.com/XasYer/steam-plugin/commit/fa3f01a32b7e7adc4f5b6ceab4f623f8821a42da))
* 优化请求 ([38e2452](https://github.com/XasYer/steam-plugin/commit/38e24529eacf83ae3e514e715aaa26f234be53d4))
* 最近游戏时长丢失 ([c9b2fb1](https://github.com/XasYer/steam-plugin/commit/c9b2fb1347a173c21ed2a79052b87d677a87e289))
* 在线状态字体颜色 ([dadeda3](https://github.com/XasYer/steam-plugin/commit/dadeda34fa46732522e7499a93e78f8125313c3a))
* 字体 ([1d7ea23](https://github.com/XasYer/steam-plugin/commit/1d7ea2338242987344acf7adb6760ce5f67f9b1e))
* 客户端id不能默认1 ([7066b3b](https://github.com/XasYer/steam-plugin/commit/7066b3b3af89b2f4c39b252705eaaf5cf94af3f3))
* 年度回顾分享图片获取失败 ([b9a6dd7](https://github.com/XasYer/steam-plugin/commit/b9a6dd7b945420df5731229031488f9c45b9e7ec))
* 开启随机Bot时不判断在线 ([f76cd96](https://github.com/XasYer/steam-plugin/commit/f76cd9675d9b081c5fa6e96466f73eb7c32985e3))
* 推送状态背景颜色 ([34f93e8](https://github.com/XasYer/steam-plugin/commit/34f93e8681b85c573b0ebb078fe67e61a8a7c5ea))
* 文字推送 ([b05cb2c](https://github.com/XasYer/steam-plugin/commit/b05cb2ce1db1f27ec3e0157dabc1337f96e9ec40))
* 添加apiKey ([3da0e30](https://github.com/XasYer/steam-plugin/commit/3da0e30c90a9c0220e7ebf64fa63d522475dbaed))
* 访问失败的默认值 ([846e38e](https://github.com/XasYer/steam-plugin/commit/846e38ebff83930d18c5271471c06445220c749f))


### Performance Improvements

* apiKey修改为数组, 可配置多个apiKey, 随机选择一个进行请求 ([7bf8716](https://github.com/XasYer/steam-plugin/commit/7bf8716ea49019b93f8bcb2be8e45965acc40994))
* steam状态可用canvas渲染 包括gif ([92272b1](https://github.com/XasYer/steam-plugin/commit/92272b126f2b503cc864019205aab1d0e8da88c4))
* 优化api参数 ([a3ad0e6](https://github.com/XasYer/steam-plugin/commit/a3ad0e66cc56c58e6b2805a8a6c01e99e31bb4f6))
* 优化扫码登录 ([f018be2](https://github.com/XasYer/steam-plugin/commit/f018be25be2b35b50f4c4c5a326ced519e905744))
* 优化扫码登录 ([c6009fc](https://github.com/XasYer/steam-plugin/commit/c6009fc935478e91042a8576293730322bb6c19b))
* 优化样式 ([67698b1](https://github.com/XasYer/steam-plugin/commit/67698b1cfdb846b5c93eea021672e5f1b8e807bf))
* 优化错误日志 ([167cab0](https://github.com/XasYer/steam-plugin/commit/167cab0f1d3a841131717f4910ae1445d467ad39))
* 可设置统计黑白名单中的群 ([63d0c05](https://github.com/XasYer/steam-plugin/commit/63d0c05b16126464f8c553d1f2c139728b052b18))
* 可选canvas渲染图片 ([2af9b20](https://github.com/XasYer/steam-plugin/commit/2af9b20c5e924a90b990bddada58fe25d829ae00))
* 可选是否监听文件改变 ([0c4faf1](https://github.com/XasYer/steam-plugin/commit/0c4faf16f807ebc289a60def5117170c672e8303))
* 可选是否监听文件改变 ([0caa798](https://github.com/XasYer/steam-plugin/commit/0caa7986c5c9491aebc5348aac3b6f9abe5dcd34))
* 定时任务429时可切换其他api查询 ([3026c3c](https://github.com/XasYer/steam-plugin/commit/3026c3c12dd757a85101e69d5106fa57555df305))
* 推送模式3 细化推送开关 ([6ab1edc](https://github.com/XasYer/steam-plugin/commit/6ab1edcea52587fc7361a22eb7f0fcbb879473ac))
* 监听文件 ([9ca613d](https://github.com/XasYer/steam-plugin/commit/9ca613dcc1f350f4351168304b96919b366cab1c))
* 请求429时如果有配置多个key则使用其他key重试 ([e9d39f5](https://github.com/XasYer/steam-plugin/commit/e9d39f5fb39c5ea8652488ba98354b53328e01a0))
* 部分中文header ([c1edd07](https://github.com/XasYer/steam-plugin/commit/c1edd07a6b9fa1e549c6f96dbe20e09741f318c3))
* 部分接口返回中文游戏名 ([1de8cc0](https://github.com/XasYer/steam-plugin/commit/1de8cc094569b8c0fb5c90eb586d779640a7aa8a))
* 配置多个apiKey时负载均衡 ([6870655](https://github.com/XasYer/steam-plugin/commit/68706555fe982afcba0c8a6949445258d144a64a))

## [1.8.1](https://github.com/XasYer/steam-plugin/compare/v1.8.0...v1.8.1) (2024-12-21)


### Bug Fixes

* 头像显示 ([fcbb112](https://github.com/XasYer/steam-plugin/commit/fcbb11223e1e9b9a444efb6a5c749321f56c8bfb))


### Performance Improvements

* 优化样式 ([1b15e14](https://github.com/XasYer/steam-plugin/commit/1b15e14976637ac9e2195afdcd84784577ac1d0c))
* 可配置必须由#触发指令 ([dc21e02](https://github.com/XasYer/steam-plugin/commit/dc21e02146fd77bc18d2c94794cf382c568b9056))
* 可配置某些提示词, 可自行查看config/tips.yaml ([12e8bf0](https://github.com/XasYer/steam-plugin/commit/12e8bf0b6691d25d1a29fde4277db7beece6e562))

## [1.8.0](https://github.com/XasYer/steam-plugin/compare/v1.7.4...v1.8.0) (2024-12-20)


### Features

* steam年度回顾分享图片 ([d700261](https://github.com/XasYer/steam-plugin/commit/d70026141b72b218d658f508774b57c94883696f))
* steam年度回顾分享图片 ([dc20839](https://github.com/XasYer/steam-plugin/commit/dc2083951301271b0627a2f17ed9090daf089feb))
* 销量排位 玩家人数排行 详细请看帮助 ([c6ab0c4](https://github.com/XasYer/steam-plugin/commit/c6ab0c482932fdbbc36e5b0f787e5bb479feebe5))


### Bug Fixes

* dev ([1b612f2](https://github.com/XasYer/steam-plugin/commit/1b612f29c82e957131304f7da74194433c5256a2))
* 可能没有 ([d25961b](https://github.com/XasYer/steam-plugin/commit/d25961bd978d12aba837ae4423e084fa50a874af))
* 指定年度有误 ([45bcf31](https://github.com/XasYer/steam-plugin/commit/45bcf31cd1af96b7ddf4182708f3fb36a3b40165))
* 错误的steamId ([4d09068](https://github.com/XasYer/steam-plugin/commit/4d09068c575a8eb9e2991b63e2582deb8fa6d1cf))


### Reverts

* 只能获取apiKey对应的steaamid的信息 ([6327677](https://github.com/XasYer/steam-plugin/commit/63276779d0a909dd332a9bee66be98e4988b311b))

## [1.7.4](https://github.com/XasYer/steam-plugin/compare/v1.7.3...v1.7.4) (2024-12-18)


### Bug Fixes

* #steam不能at & 库存没有要查询的成就的游戏 ([953f678](https://github.com/XasYer/steam-plugin/commit/953f6780f185d773490746b800cc5bced51b38a5))
* #steam有概率加载不出头像 ([d9b7cb2](https://github.com/XasYer/steam-plugin/commit/d9b7cb255bf42e64f01dac586fe7738e745eb170))
* 历史记录统计有误 ([8b6c967](https://github.com/XasYer/steam-plugin/commit/8b6c967f2d6aad8364697ab4664f49e34f3ff86c))
* 成就统计的错误输出 ([80b643f](https://github.com/XasYer/steam-plugin/commit/80b643f155834f6c08d8ad82cddf0dcb2d08f76e))
* 数组类型的参数 ([d84ba74](https://github.com/XasYer/steam-plugin/commit/d84ba743efbffe40d0bf2fc81c877f3c3bd3b457))
* 还是数组 ([8d83d4b](https://github.com/XasYer/steam-plugin/commit/8d83d4bb37047f7f67e1df58ba3445f928ad1755))


### Performance Improvements

* steamdev ([9f72645](https://github.com/XasYer/steam-plugin/commit/9f7264559390bd55874fda564dcd4171714c98db))
* 优化解绑发送的消息 ([bf39bad](https://github.com/XasYer/steam-plugin/commit/bf39bad313d55004d87c90dcaea245af03dc850e))
* 将schinese添加到所有请求 ([f4aacf5](https://github.com/XasYer/steam-plugin/commit/f4aacf5b64f68e08fd0c8ad253500aadfda95969))

## [1.7.3](https://github.com/XasYer/steam-plugin/compare/v1.7.2...v1.7.3) (2024-12-15)


### Performance Improvements

* #steam绑定 渲染成图片 ([65f5def](https://github.com/XasYer/steam-plugin/commit/65f5def50e7f35d56073cfc1579fa1d940f492be))
* gif新增视频模式 ([a888aa9](https://github.com/XasYer/steam-plugin/commit/a888aa98e6647e7b3b89ea6ab1dff8b7e96e8f2f))
* 可设置帧率 ([27a3ce7](https://github.com/XasYer/steam-plugin/commit/27a3ce7cfe8ef5e8bef26dc2106edf304539aa25))
* 增加tip ([138fafd](https://github.com/XasYer/steam-plugin/commit/138fafd1bf8bfccd27af0f1827389489cbce9b0a))
* 新增gif设置, 目前可将`#steam状态`转换成动图 ([bf58d74](https://github.com/XasYer/steam-plugin/commit/bf58d74066124c67820874e584d508e55e665590))

## [1.7.2](https://github.com/XasYer/steam-plugin/compare/v1.7.1...v1.7.2) (2024-12-14)


### Bug Fixes

* 在多个群开启统计时只会统计一个群 ([bd8ad0c](https://github.com/XasYer/steam-plugin/commit/bd8ad0ca24ee2216bdf63457420f591048656855))
* 群统计中相同的游戏没有组合在一起 ([cfaf66f](https://github.com/XasYer/steam-plugin/commit/cfaf66f8586a00063c932c5e4d9d5e5151879069))
* 默认1次 ([01568f0](https://github.com/XasYer/steam-plugin/commit/01568f0aed8a8f6e24016d9fa706bfb8a2bf3945))

## [1.7.1](https://github.com/XasYer/steam-plugin/compare/v1.7.0...v1.7.1) (2024-12-12)


### Performance Improvements

* 支持设置插件优先级 ([853c4d5](https://github.com/XasYer/steam-plugin/commit/853c4d5d814c72e756e202d35cbdb87d4ffddb89))

## [1.7.0](https://github.com/XasYer/steam-plugin/compare/v1.6.4...v1.7.0) (2024-12-11)


### Features

* steam群统计 ([628fd48](https://github.com/XasYer/steam-plugin/commit/628fd48c3a9554e57007c7179db1f1cce4d364a0))
* 增加roll游戏功能 ([7611c70](https://github.com/XasYer/steam-plugin/commit/7611c709de4fa9abdebcce5ffb290b13ba9f31d6))


### Bug Fixes

* 游玩0次 ([c3a6143](https://github.com/XasYer/steam-plugin/commit/c3a61432d7d2c260d790eb99edd31b3bed4e08cd))
* 补充误删的函数 ([c627e9a](https://github.com/XasYer/steam-plugin/commit/c627e9a38cbf4b11f573d777c4b1ad709dddcc7f))

## [1.6.4](https://github.com/XasYer/steam-plugin/compare/v1.6.3...v1.6.4) (2024-12-06)


### Bug Fixes

* 反代错误时不输出反代地址 ([7efd160](https://github.com/XasYer/steam-plugin/commit/7efd160238eaf2732fffb196d3fe02803ad5bc92))


### Performance Improvements

* `#steam设置随机bot开启` 仅限TRSS ([4c35030](https://github.com/XasYer/steam-plugin/commit/4c350303f783b5ee33fd48fc0792212c8a5d7fc2))

## [1.6.3](https://github.com/XasYer/steam-plugin/compare/v1.6.2...v1.6.3) (2024-12-02)


### Performance Improvements

* 可开关日志输出 ([492d498](https://github.com/XasYer/steam-plugin/commit/492d49879db42316a945eb58aeed425d497f4606))
* 更换静态图链接不使用通用反代 ([cd2cbdb](https://github.com/XasYer/steam-plugin/commit/cd2cbdb63ecf40f05c69b3e26d1fcde1f4c3a67e))

## [1.6.2](https://github.com/XasYer/steam-plugin/compare/v1.6.1...v1.6.2) (2024-12-01)


### Bug Fixes

* typo ([4200578](https://github.com/XasYer/steam-plugin/commit/4200578df8907d75bb0ea3d5db57372cf4f4c6fb))
* 投降喵 ([6f23550](https://github.com/XasYer/steam-plugin/commit/6f2355066519607b0c856ea4846d6f600c9d52e6))
* 未开启steam头像时图片失败 ([64b89d3](https://github.com/XasYer/steam-plugin/commit/64b89d38ec20b513395eabd3b8cce6775136b9fd))


### Performance Improvements

* axios 1.7.7 -&gt; 1.7.8 ([6c48870](https://github.com/XasYer/steam-plugin/commit/6c488700a482803b9bb86da0f145fb9dd6d8ca6d))
* steam状态改为图片 ([10cfb83](https://github.com/XasYer/steam-plugin/commit/10cfb838408bbf2b18f281b749a62755c707ff69))
* steam静态图走通用反代,更新反代教程 ([8b6e8af](https://github.com/XasYer/steam-plugin/commit/8b6e8af43df2370ff6da3ff934d4a527614a5082))
* 字体加个描边 ([0114e85](https://github.com/XasYer/steam-plugin/commit/0114e85b22ee150ece9b5c920adbb49254ca7336))
* 缓存图片到本地 ([81045e3](https://github.com/XasYer/steam-plugin/commit/81045e31f2290273e837dd5c8e18a325c301677a))

## [1.6.1](https://github.com/XasYer/steam-plugin/compare/v1.6.0...v1.6.1) (2024-11-29)


### Bug Fixes

* 好像没用 ([4f37a99](https://github.com/XasYer/steam-plugin/commit/4f37a997774efef54a7ec5bedd3ae580022882f6))
* 没判断 ([decafaa](https://github.com/XasYer/steam-plugin/commit/decafaa8ef697911d899d5066ab3d7b77cff8be4))


### Performance Improvements

* 主人可强制解绑某个steamId不需要艾特 ([b3bf892](https://github.com/XasYer/steam-plugin/commit/b3bf892f2ee3a30a6370e43a75ce62e2a19301f8))
* 没有填apiKey时输出提示 ([74df179](https://github.com/XasYer/steam-plugin/commit/74df179857158f86734210d1683a9116589bfb80))

## [1.6.0](https://github.com/XasYer/steam-plugin/compare/v1.5.2...v1.6.0) (2024-11-27)


### Features

* 在线状态推送 ([de6e106](https://github.com/XasYer/steam-plugin/commit/de6e106060949a6eb564663f6ef0efa99ca69572))


### Bug Fixes

* 不对 ([4c9ff00](https://github.com/XasYer/steam-plugin/commit/4c9ff008a0d83c44f2b614d14d9dd706dff31aff))
* 会推送undefined ([aa0907c](https://github.com/XasYer/steam-plugin/commit/aa0907c00360e1e6527f2516e7332c7255967bf3))
* 全部群友不判断黑白名单 ([1670744](https://github.com/XasYer/steam-plugin/commit/1670744a73574cb078166721d3a460ec675246b3))
* 定时任务获取图片 ([211d34b](https://github.com/XasYer/steam-plugin/commit/211d34b5c9030daa61d3a209f6ad55b63fcc5157))
* 布什,戈门 ([9d9bb43](https://github.com/XasYer/steam-plugin/commit/9d9bb4361272067867f8034c70af18852380f99d))
* 状态改变时重复推送开始游玩 ([4a1b649](https://github.com/XasYer/steam-plugin/commit/4a1b649823dee60fa91b906b43a2ea66697dc8e6))
* 离开时单独发图片 ([bbd4494](https://github.com/XasYer/steam-plugin/commit/bbd44942771b6db2f62c9e0a9b5850720efc644d))
* 获取本群的昵称 ([f97e26c](https://github.com/XasYer/steam-plugin/commit/f97e26c91afd8e5a02a700c26a8c874d4de15763))
* 重复推送结束游玩 ([7e507f2](https://github.com/XasYer/steam-plugin/commit/7e507f22a62cb4175f8064b13533ec7524125b5a))


### Performance Improvements

* 仅推送上下线 ([3ca964a](https://github.com/XasYer/steam-plugin/commit/3ca964a29c9eec40df3718ebd58704bc869f6a4b))
* 优化愿望单请求 ([498b811](https://github.com/XasYer/steam-plugin/commit/498b81165326c74767e0e4362b15c52935f96206))
* 增加几个api,以后可能用得上 ([ada1c5d](https://github.com/XasYer/steam-plugin/commit/ada1c5dd66659800cfdb8c3c1d3d870b784d8b73))

## [1.5.2](https://github.com/XasYer/steam-plugin/compare/v1.5.1...v1.5.2) (2024-11-26)


### Bug Fixes

* proxy代理 ([e97cf9a](https://github.com/XasYer/steam-plugin/commit/e97cf9a763687662b1b0a126d9b2f33944ad8da9))
* 判断一下群 ([9791fcc](https://github.com/XasYer/steam-plugin/commit/9791fcc29b8ad37b7cd12caa69a0ccc44ff09628))


### Performance Improvements

* 没填apiKey时不进行推送 ([dc4d6a6](https://github.com/XasYer/steam-plugin/commit/dc4d6a63f98dfbe48213b2a5dfda61f90d88e19e))
* 通过群成员列表获得steamId & 全部群友在玩什么 ([9c33c83](https://github.com/XasYer/steam-plugin/commit/9c33c833af7f79aa8b3eaae47301c2f48a0a6ba9))

## [1.5.1](https://github.com/XasYer/steam-plugin/compare/v1.5.0...v1.5.1) (2024-11-25)


### Performance Improvements

* 可设置是否展示steam头像 ([a002998](https://github.com/XasYer/steam-plugin/commit/a0029983b2a855de1442d0db90d26efbcf7c5a37))

## [1.5.0](https://github.com/XasYer/steam-plugin/compare/v1.4.0...v1.5.0) (2024-11-24)


### Features

* steam推送列表 & 群友在玩什么 ([1c13669](https://github.com/XasYer/steam-plugin/commit/1c13669bcea3dfb4a47f7f5801c47e92e98046e8))
* steam设置推送模式 ([f62da12](https://github.com/XasYer/steam-plugin/commit/f62da12327e1d2eb7b05830849d78e03f8189ebc))
* 设置通用反代 ([fb1a52d](https://github.com/XasYer/steam-plugin/commit/fb1a52d269657b0345b8445b6789438884c59ec0))


### Bug Fixes

* botId ([4e7270b](https://github.com/XasYer/steam-plugin/commit/4e7270b843e81e82704bf904d63f4eab13cf7db7))
* color ([2c3c5bc](https://github.com/XasYer/steam-plugin/commit/2c3c5bcd2c0fca9d53eef76aa557a569a6e5983f))
* 判断错了 ([846423a](https://github.com/XasYer/steam-plugin/commit/846423a9ac48995a9a406ab4c64169c4f3e782e0))
* 我是笨蛋 ([35045b2](https://github.com/XasYer/steam-plugin/commit/35045b273cc42bb9627bdc8da5c7c1ac98b23574))
* 结束的图片和开始的图片一样 ([27c2067](https://github.com/XasYer/steam-plugin/commit/27c20670b2f0f955bfa162210cf4952655c571e7))
* 群友在玩什么图片加载失败 ([f1d7ca0](https://github.com/XasYer/steam-plugin/commit/f1d7ca05ffa0e4a08af712ac92b49225c6875e1c))
* 设置不了 ([78c11ee](https://github.com/XasYer/steam-plugin/commit/78c11ee4af793484e32b97a07327e80aaac7e3a1))
* 重复推送 ([3af7706](https://github.com/XasYer/steam-plugin/commit/3af7706d7dfb8f02df5f0938a67c1033ded3df98))


### Performance Improvements

* steam设置每行个数 ([ce68d52](https://github.com/XasYer/steam-plugin/commit/ce68d52eae8c18621d07f74b398f802fb8824608))
* 优化图片 ([bc00a96](https://github.com/XasYer/steam-plugin/commit/bc00a96425004792966678dedd517ede376ca467))
* 优化群友在玩什么图片 ([adc83a5](https://github.com/XasYer/steam-plugin/commit/adc83a515846b5758c0a52645587046ea7c873ba))
* 可使用序号解除和切换绑定 ([63b8d63](https://github.com/XasYer/steam-plugin/commit/63b8d639f2710f96ca8fa8909561f1931c258551))
* 可设置超过多少游戏时隐藏剩余游戏 ([0af520e](https://github.com/XasYer/steam-plugin/commit/0af520ed000a0a9a2625319d2efd7d970324d60a))
* 图片结束时长 ([48a6625](https://github.com/XasYer/steam-plugin/commit/48a6625804fafb441b3e292cfb05bbd7d0523960))
* 推送bot黑白名单 ([8f86d12](https://github.com/XasYer/steam-plugin/commit/8f86d128b6514d40967d9c8eb5dfc75379d7df70))
* 推送列表图片 ([c8d7464](https://github.com/XasYer/steam-plugin/commit/c8d746416a958a5d1eebed60d1f5634bef7f5586))
* 状态排序 ([d688741](https://github.com/XasYer/steam-plugin/commit/d688741af10b05536a252e1e3a7142d668ce421e))
* 获取用户名 ([ea36f3c](https://github.com/XasYer/steam-plugin/commit/ea36f3cb9e03e831272eadf10b3847e54b1cac9a))

## [1.4.0](https://github.com/XasYer/steam-plugin/compare/v1.3.0...v1.4.0) (2024-11-22)


### Features

* steam成就统计 & steam在线统计 ([5380db7](https://github.com/XasYer/steam-plugin/commit/5380db7247c4666c8b3417f07acb819bf7aa57e3))
* steam评论 ([31f0ff7](https://github.com/XasYer/steam-plugin/commit/31f0ff747f1c269189ee8dc9306f0eb8eab3a40f))


### Bug Fixes

* 全局redis ([517aa10](https://github.com/XasYer/steam-plugin/commit/517aa10e1f2cad9001f503dc33923fb63989e15d))
* 没有删除黑白名单 ([e1f51c8](https://github.com/XasYer/steam-plugin/commit/e1f51c81f07fd3ad142bcd84777c92ea97093dd9))


### Performance Improvements

* steam设置默认推送 ([da69bbe](https://github.com/XasYer/steam-plugin/commit/da69bbe95917b2b7c08bb445c387775ad1c47988))
* 优化帮助图 ([1712fd2](https://github.com/XasYer/steam-plugin/commit/1712fd28abe58aed7599f2af2bebe645adfd5a9c))
* 优化评论图片 ([dbd0b5e](https://github.com/XasYer/steam-plugin/commit/dbd0b5e70ac54947fbcb0cbdec9d59665f08acec))
* 优化锅巴配置项 ([4ce4ee2](https://github.com/XasYer/steam-plugin/commit/4ce4ee285dd1e5e944c1501684b18b61c50b384c))
* 新增api和store反代 ([63b98dc](https://github.com/XasYer/steam-plugin/commit/63b98dc0374c0463b698dca9dfdfba8df28d8748))
* 日志输出 ([07c0f34](https://github.com/XasYer/steam-plugin/commit/07c0f342ad8e5aba157df1cf59eb7c4f98b804ed))
* 更新代理依赖 ([e9a6121](https://github.com/XasYer/steam-plugin/commit/e9a61215a7ab36ada55f4a2a03f9f3d1234dbb08))
* 设置渲染精度 ([af72653](https://github.com/XasYer/steam-plugin/commit/af726533de6e0f972e73d559807f4028c4c5e7b4))
* 锅巴配置项自动获取 ([c21fd2c](https://github.com/XasYer/steam-plugin/commit/c21fd2c988f785ad304993197215dceb331bab1b))

## [1.3.0](https://github.com/XasYer/steam-plugin/compare/v1.2.0...v1.3.0) (2024-11-21)


### Features

* steam开启/关闭推送 ([bc3fcff](https://github.com/XasYer/steam-plugin/commit/bc3fcff32e1f903ca8205f0b5daa1d6ed7c5a5a3))
* steam成就 & steam统计 ([a946ce8](https://github.com/XasYer/steam-plugin/commit/a946ce8b8b86b9822b6e60ce03f5b2734b513b10))
* steam推送黑/白名单 ([06efe48](https://github.com/XasYer/steam-plugin/commit/06efe486a14d88ae762b3268491195fe13e2d1ec))


### Performance Improvements

* 可配置超时时间 ([aaea47d](https://github.com/XasYer/steam-plugin/commit/aaea47d7ae7595929822bc5e1ab1dcfad7217069))
* 搜索为空 ([d460d76](https://github.com/XasYer/steam-plugin/commit/d460d760bf6e4d789fbe169c64b140d401f22457))
* 更改图片渲染方式 ([5506851](https://github.com/XasYer/steam-plugin/commit/550685183b7b948a8b74cfa36454ee9384b35db0))

## [1.2.0](https://github.com/XasYer/steam-plugin/compare/v1.1.0...v1.2.0) (2024-11-20)


### Features

* steam搜索 ([9d15f14](https://github.com/XasYer/steam-plugin/commit/9d15f144a2fb37f5d4c89cfc3466b0311ef12ae5))
* steam特惠 ([b7000a8](https://github.com/XasYer/steam-plugin/commit/b7000a84b81e786384aadf28dc4895f424c2936d))


### Bug Fixes

* 图片报错 ([0a31520](https://github.com/XasYer/steam-plugin/commit/0a3152013d14c142f7d8f906a14ba11cbd6fb145))
* 绑定了但没完全绑定 ([5986d03](https://github.com/XasYer/steam-plugin/commit/5986d03d4e6c59b620aec55d525d8a7251452e9d))
* 设置没判断主人 ([b762ce5](https://github.com/XasYer/steam-plugin/commit/b762ce5476bbf4ecc00de26c8828dfeea14f114b))

## [1.1.0](https://github.com/XasYer/steam-plugin/compare/v1.0.0...v1.1.0) (2024-11-20)


### Features

* 帮助 & 设置 ([aedc7d8](https://github.com/XasYer/steam-plugin/commit/aedc7d88b36426b8105dfcf4ef67311821d32333))

## 1.0.0 (2024-11-20)


### Features

* 适配karin ([a80de7e](https://github.com/XasYer/steam-plugin/commit/a80de7e7579c8d9f71e5fb511e21fd305d047185))
* steam愿望单 ([20e7795](https://github.com/XasYer/steam-plugin/commit/20e7795bd766ebe38b696ec5ea4837d521918171))
* steam库存 ([20e7795](https://github.com/XasYer/steam-plugin/commit/20e7795bd766ebe38b696ec5ea4837d521918171))
* steam最近游玩 ([20e7795](https://github.com/XasYer/steam-plugin/commit/20e7795bd766ebe38b696ec5ea4837d521918171))
* steam信息 ([20e7795](https://github.com/XasYer/steam-plugin/commit/20e7795bd766ebe38b696ec5ea4837d521918171))
* steam绑定 ([20e7795](https://github.com/XasYer/steam-plugin/commit/20e7795bd766ebe38b696ec5ea4837d521918171))
* steam解除绑定 ([20e7795](https://github.com/XasYer/steam-plugin/commit/20e7795bd766ebe38b696ec5ea4837d521918171))
* 游玩通知 结束通知 ([20e7795](https://github.com/XasYer/steam-plugin/commit/20e7795bd766ebe38b696ec5ea4837d521918171))
