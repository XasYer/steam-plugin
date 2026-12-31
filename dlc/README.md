# DLC 扩展指南

项目默认只提供这份指南。如需试用，请将[问候助手示例](#问候助手示例)复制到本地，发送 `#steam加载DLC greeting`。

[安装和移除](#安装和移除) · [管理指令](#管理指令) · [自动安装依赖](#自动安装依赖) · [版本和依赖](#版本和依赖) · [服务与指令拦截](#服务与指令拦截) · [绑定验证](#在写入前验证绑定) · [数据库和缓存](#数据库和缓存) · [指令参数](#指令参数) · [自定义正则](#自定义正则) · [权限和优先级](#权限和优先级) · [原生 App 写法](#原生-app-写法) · [定时任务和事件](#定时任务和事件) · [生命周期](#生命周期) · [读取配置](#在指令外读取配置) · [界面主题](#界面主题) · [跨 DLC 主题](#跨-dlc-主题) · [渲染图片](#渲染图片) · [直接调用主插件函数](#直接调用主插件函数)

每个 DLC 安装在 `steam-plugin/dlc/` 下的独立子目录，入口为 `index.js`。目录名可以包含小写英文字母、数字、下划线和短横线，首字符须为字母或数字。入口可以通过相对路径导入同目录下的其他文件。

主插件在 [components/dlc/](../components/dlc/) 中实现加载、运行和更新，在 [apps/dlc.js](../apps/dlc.js) 中定义管理指令。安装扩展时只需使用项目根目录下的 `dlc/`。需要给已有功能补充数据时，可直接阅读[扩展权限](#扩展权限与凭据)、[账号与推送事件](#账号与推送事件)和[请求取消](#请求取消)。

## 安装和移除

**请先检查来源和代码。** 安装和更新可能立即执行仓库中的代码。DLC 在机器人进程内运行，能访问该进程的文件、网络和凭据。

- **从 Git 安装**　以[网页后台](https://github.com/XasYer/steam-admin)为例，机器人主人发送 `#steam安装DLC https://github.com/XasYer/steam-admin.git`，安装到 `dlc/steam-admin/`。其他扩展可换用对应的 HTTPS 克隆地址。仓库根目录需要有 `index.js`。有生产依赖时会先安装依赖，成功后自动加载。
- **手动安装**　将扩展放到 `dlc/greeting/`，确认入口是 `dlc/greeting/index.js`。若有额外依赖，先发送 `#steam安装DLC依赖 greeting`。状态为“未加载”时再发送 `#steam加载DLC greeting`。
- **查看与设置**　打开 `#steam帮助` 查看对应分组。主人可使用 `#steam设置` 或锅巴面板调整选项。即使开关关闭，加载时仍会导入入口文件。
- **彻底移除**　先发送 `#steam卸载DLC greeting`，再将目录移出 `dlc/`。保留原配置和目录名，装回时就能沿用设置。

修改扩展代码后可以用 `#steam重载DLC greeting` 应用变更。通过设置指令和锅巴修改配置后直接生效。手动编辑 YAML 的热更新沿用主插件的 `watchFile` 设置。

Git 只跟踪 `dlc/README.md`，忽略此目录下的其他文件和自动生成的 `config/config/dlc_<目录名>.yaml`。迁移机器人时请单独备份本地 DLC 和配置。

开发时可以选用下面的声明式写法，或复用内置模块的[原生 App 写法](#原生-app-写法)。两种方式共用配置、帮助、权限与生命周期。

## 管理指令

以下指令仅机器人主人可用，无需 Steam API Key。参数推荐使用目录名，也可使用已加载扩展的名称。

| 指令 | 作用 |
| --- | --- |
| `#steamDLC列表` | 扫描本地目录，显示已启用、已停用、等待依赖、未加载和加载失败等状态 |
| `#steamDLC详情 greeting` | 查看版本、作者、简介、仓库、最低版本、依赖状态、指令和任务数量、耗时及失败次数 |
| `#steam安装DLC https://github.com/XasYer/steam-admin.git` | 从可信 Git 仓库安装并加载。可在地址后加空格和自定义目录名 |
| `#steam安装DLC依赖 greeting` | 安装或修复本地扩展的生产依赖，不拉取 Git 更新 |
| `#steam更新DLC greeting` | 拉取新提交，按需更新生产依赖并重载 |
| `#steam更新DLC 全部` | 按已知依赖顺序更新本地 DLC，先更新依赖再更新使用它的扩展，汇总每项结果，也可用 `#steam更新全部DLC` |
| `#steam加载DLC greeting` | 首次安装或卸载后，从本地目录加载 |
| `#steam启用DLC greeting` | 打开总开关，启动失败会将开关恢复为关闭 |
| `#steam停用DLC greeting` | 关闭总开关，保留设置入口 |
| `#steam重载DLC greeting` | 读取新版代码、更新配置和指令。启动失败时尝试恢复原来的代码和 YAML |
| `#steam卸载DLC greeting` | 移除本次运行中的规则、帮助、设置入口、任务和监听，保留文件与数据 |
| `#steamDLC日志 greeting` | 主人私聊查看最近 10 条独立日志 |

服务管理同样限机器人主人使用，名称按服务列表原样填写。

| 指令 | 作用 |
| --- | --- |
| `#steam服务列表`、`#steam服务列表 command.bind` | 浏览根目录或某个分组下的服务和指令 |
| `#steam服务详情 command.bind` | 查看单个目标的来源、增强顺序、次数和平均耗时 |
| `#steam服务状态`、`#steam服务状态 api` | 查看已增强及临时恢复的目标，可限制范围 |
| `#steam服务恢复 command.bind` | 临时跳过该目标的全部增强和替换，其他目标及原权限检查不变 |
| `#steam服务启用 command.bind` | 重新应用该目标当前已注册的增强 |

恢复只影响一个具体目标，不会卸载 DLC。恢复状态不写入配置，目标注销或进程重启后重置。要长期停用某个扩展，请使用 `#steam停用DLC 目录名`。

### Git 安装与更新

- 机器人运行环境需能执行 `git`。只接收 HTTPS 克隆地址，请勿在消息中附带账号、密码或令牌。
- 省略目录名时取仓库名，去掉末尾的 `.git`，转为小写并将点替换为短横线。例如 `My.Tools.git` 会安装到 `dlc/my-tools/`。同名目录已存在时不会覆盖。
- 更新使用 DLC 自身独立 Git 仓库的 `origin` 和当前分支的远程同名分支。声明中的 `repository` 只供展示。手动复制的目录没有独立仓库时会跳过，可手动替换文件再发送 `#steam重载DLC greeting`。
- 更新仅允许快进。检测到本地改动、未跟踪文件或分支分叉时会停止更新该项。本地已是最新或领先远端时无需更新，不会重启。已卸载的扩展仅更新磁盘文件。
- 停用或等待依赖时，更新不会强制启动扩展。首次启动成功前，旧版独有的字段会保留在原 YAML 中，设置页只显示新版声明的字段。回退所需的分支和提交号保存在该仓库的 `.git/steam-dlc-pending.json`，不会另存配置内容。
- 如果新版入口无效、依赖检查或启动失败，会尝试回退到原提交并恢复原配置。连续更新了多个尚未启动的版本时，首次启用失败会尝试回到这轮更新前的版本，并保持关闭。若本地有改动或分支、提交已变化，请先检查仓库。已提交的数据库迁移和扩展自行执行的外部操作无法自动撤销。

代码更新由管理指令触发。卸载后若目录仍在，重启时会再次扫描该目录。需要长期停用可关闭开关，彻底移除可在卸载后将目录移出 `dlc/`。下次以原目录名安装时，可以继续使用原来的配置和数据库。

支持按插件串行操作的 TRSS 会单独替换 DLC 指令，保留内置应用和其他插件。宿主不支持或同步失败时，通过管理应用转发新增指令，扩展内部按优先级排序，跨插件优先级需要重启后生效。支持 `node:module.registerHooks` 的 Node.js 会一起刷新扩展目录内的相对导入。较早的 Node.js 修改了被导入的子模块后可能仍需重启。更新依赖后如果仍使用旧模块，尤其是原生模块，请重启机器人。

### 自动安装依赖

`#steam安装DLC` 会读取仓库根目录的 `package.json`。没有清单、只有开发依赖，或 `dependencies` 和 `optionalDependencies` 都为空时，直接加载，无需运行包管理器。只复用主插件已有依赖的扩展也可以省略这两项。

| 仓库中的锁文件 | 运行环境需要的工具 |
| --- | --- |
| `package-lock.json` 或 `npm-shrinkwrap.json` | [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/)，两者同时存在时以 shrinkwrap 为准 |
| `pnpm-lock.yaml` | [pnpm install](https://pnpm.io/cli/install)，独立安装，跳过外层工作区 |
| `yarn.lock` | [Yarn Classic](https://classic.yarnpkg.com/en/docs/cli/install/) 或与锁文件匹配、支持 [workspaces focus --production](https://yarnpkg.com/cli/workspaces/focus) 的新版 Yarn |
| 无锁文件 | 优先使用 pnpm。找不到 pnpm 时自动改用 npm，两者都不会生成锁文件 |

请让机器人进程能从 PATH 找到对应的包管理器。建议随扩展提交一份匹配的锁文件，将 `node_modules/` 加入扩展的 `.gitignore`。不同包管理器的锁文件并存时会提示先处理冲突。

安装、更新和手动修复都使用上表的规则。只有无锁文件且机器人从 PATH 找不到 pnpm 时才会回退到 npm。存在 `pnpm-lock.yaml` 时仍需 pnpm。若 pnpm 已启动后安装失败或超时，会直接报错并保留旧依赖。

- **安装范围**　只安装生产依赖，跳过开发依赖和安装脚本。安装器在临时目录使用清单和锁文件的副本，完成后将 `node_modules` 放到对应 DLC 目录。不会改写主插件、Yunzai 或 DLC 的清单和锁文件。
- **自动更新**　`#steam更新DLC` 会检查运行依赖声明和锁文件。只改业务代码、说明或版本号时沿用旧依赖。移除全部运行依赖时一并移除旧的 `node_modules`。普通加载、重载和机器人启动不会自动下载依赖。
- **失败处理**　单次安装最多等待 120 秒。首次安装失败会清理临时目录。更新时会保留旧依赖直到新版启动成功，安装或加载失败时尝试恢复原提交和依赖。停用期间连续更新也会保留首次更新前的备份，期间请勿清理扩展的 `.git/`。
- **手动修复**　依赖丢失或损坏时发送 `#steam安装DLC依赖 greeting`，无需修改版本号或重新克隆。已加载或上次加载失败的扩展会尝试重新加载，已停用的保持停用，未加载的仅安装到磁盘。此指令也支持没有 Git 仓库的本地扩展。
- **特殊依赖**　依赖安装只使用清单和锁文件，扩展里的私有源配置、工作区、本地路径和自定义安装钩子不会一并复制。如果必须编译原生模块或执行构建脚本，请先审查来源，再由维护者在扩展目录单独完成安装和构建，最后重载或重启。

`package.json` 的 `dependencies` 用于安装 Node.js 包。下方 `index.js` 声明的同名字段用于检查其他 DLC 的版本，仍需自行安装对应 DLC。

### 版本和依赖

将以下字段放在声明式入口的顶层。原生写法也可以使用同名具名导出。字段均可省略。

```js
export default {
  name: '问候扩展', // 帮助分组和开关名称。
  version: '1.2.0', // 使用一到三段数字，未声明时为 0.0.0。
  author: '示例作者', // 显示在详情中。
  description: '根据本地设置生成问候', // 用一句话说明用途。
  repository: 'https://example.com/greeting', // 替换为实际仓库地址。
  minPluginVersion: '1.13.3', // 所需的 Steam 主插件最低版本。
  dependencies: { greeting: '0.0.0' }, // 依赖的目录名与最低版本。
  timeout: 10000, // 每个生命周期函数的等待上限，单位为毫秒。
  init ({ logger }) {
    logger.info('初始化完成') // 日志自动带上当前扩展的目录名。
  }
}
```

- 只检查是否存在时可写 `dependencies: ['greeting']`。加载器会先加载本地依赖，检查最低版本和循环依赖。不会自动下载依赖。缺少依赖时请先安装对应 DLC，再加载目标扩展。
- 依赖被停用或卸载时，使用它的 DLC 暂停运行，保留各自开关。重载下游扩展不会重新加载手动卸载的依赖。用 `#steam加载DLC 目录名` 恢复依赖后，原先开启的 DLC 会自动恢复。重载时也会检查新版本能否满足现有依赖方的要求。
- 入口导入最长等待 10 秒。生命周期函数默认各等待 10 秒，可将 `timeout` 设为 1～120000。超时后会清理受管理的资源并继续加载其他扩展。长操作应响应 `ctx.signal`。同步死循环、顶层副作用以及已经提交的数据库操作无法通过超时或重载回滚。
- `ctx.logger` 支持 `debug`、`info`、`warn` 和 `error`，每个扩展在内存保留最近 50 条日志。详情按处理函数汇总调用次数、失败次数、平均耗时和最高耗时，最多列出 20 项。日志和统计在重载成功后重新累计。

## 问候助手示例

创建 `dlc/greeting/index.js`，写入下面的代码并加载。

```js
export default {
  name: '问候助手', // 扩展名，也是 #steam设置问候助手关闭 中的开关名。
  // 自定义设置会随扩展自动注册到设置页和锅巴面板。
  settings: {
    // greeting 是 YAML 字段名，指令通过 config.greeting 读取它。
    greeting: {
      key: '问候语', // 主人使用 #steam设置问候语早上好 修改此项。
      def: '你好', // 默认值为字符串，首次生成配置时写入。
      desc: '问候时使用的文字' // 设置说明，也会写入 YAML 注释。
    }
  },
  // 每个数组元素对应一条指令。
  commands: [
    {
      name: '问候', // 帮助页显示的主指令名称，省略 # 和 steam。
      aliases: ['打招呼'], // 可选的别名数组，共用主指令的 run 函数。
      args: '昵称', // 帮助页的参数提示，允许在指令后用空格追加昵称。
      desc: '向指定的人打招呼', // 帮助页中的指令说明。
      // 这里的规则在加载指令时读取，不会写入配置文件。
      cfg: {
        apiKey: false, // 本地问候无需配置 Steam API Key。
        steamPrefix: false // 只接受短指令，是否需要 # 由全局 requireHashTag 决定。
      },
      // e 是消息事件，第二个参数中取出指令参数 args 和当前配置 config。
      run (e, { args, config }) {
        // 优先使用指定昵称，否则读取发送人昵称，最终由主插件回复返回的文字。
        return `${config.greeting}，${args || e.sender?.nickname || '朋友'}！`
      }
    }
  ]
}
```

- 发送 `#问候 小叶` 或 `#打招呼 小叶` 可以收到「你好，小叶！」。
- 主人发送 `#steam设置问候语早上好` 修改内容。下次执行指令时会使用新值。
- 主人发送 `#steam设置问候助手关闭` 停用整个扩展，发送 `#steam设置问候助手开启` 恢复。主插件的「全部设置」不会切换扩展。
- 这个例子的配置文件是 `config/config/dlc_greeting.yaml`。

## 配置文件如何生成

机器人启动时扫描 `dlc/<目录名>/index.js`。扩展声明和指令通过校验后，加载器自动添加 `enabled` 总开关，再根据 `settings` 生成 `config/config/dlc_<目录名>.yaml`。扩展无需在 `config/default_config/` 下额外维护模板。

首次加载[问候助手](#问候助手示例)时，会创建 `config/config/dlc_greeting.yaml`。

```yaml
# 问候助手 · 启用该 DLC 的指令、帮助、任务和事件
enabled: true
# 问候语 · 问候时使用的文字
greeting: 你好
```

- `greeting` 来自 `settings` 的字段名，初始值取自 `def`，注释由 `key` 和可选的 `desc` 组成。主人发送 `#steam设置问候语早上好` 后，文件中会保存 `greeting: 早上好`。
- 加载或重载时按最新声明更新字段顺序和注释。保留同名字段的旧值，新增字段使用默认值，删除已移除或未声明的字段。改字段名会被视为删除旧项并新增一项。
- 通过设置指令或锅巴修改后立即生效。手动修改 YAML 需要开启 `watchFile` 才能热更新，否则重启后生效。
- `commands[].cfg` 中的 `steamPrefix`、`group` 等规则只在加载代码时读取。修改这些规则后请重载对应 DLC。

## 扩展声明

| 字段 | 含义 |
| --- | --- |
| `name` | 扩展名称，兼作总开关指令名。系统自动提供 `config.enabled`，默认开启 |
| `settings` | 可选配置。字段名以英文字母开头，后续可使用字母、数字和下划线。各扩展的字段名彼此独立 |
| `templates` | 可选的[界面主题](#界面主题)，可以覆盖内置页面和其他 DLC 开放的页面 |
| `themePages` | 可选的[跨 DLC 主题](#跨-dlc-主题)声明，列出本 DLC 允许替换的本地页面及其公开字段。默认不开放 |
| `templatePriority` | 主题优先级的初始值，默认 100，数字越小越优先 |
| `commands` | 可选的指令数组。每条指令需要 `name`、`run`，建议填写 `desc` 供帮助页显示 |
| `commands[].name` | 主指令名称，显示在帮助页 |
| `commands[].aliases` | 可选的别名数组，和主指令共用参数、前缀及处理函数 |
| `commands[].args` | 可选，填写一个字符串或一组参数名。声明类型决定帮助页的提示和 `ctx.args` 的类型 |
| `commands[].reg` | 可选的自定义正则，直接匹配消息，捕获结果从 `ctx.match` 读取 |
| `commands[].title` | 自定义帮助标题，设为 `false` 可隐藏此条指令 |
| `commands[].summary` | 一组相邻指令可引用同一个 `{ title, desc, count }` 对象合并帮助行。`count` 填指令条数。权限筛选后若少了其中一条，剩余指令仍按原说明展示 |
| `tasks`、`events` | 定时任务与事件列表，支持无指令的后台扩展 |
| `cfg`、`commands[].cfg` | 支持 `permission`、`require`、`priority`，沿用主插件的 `apiKey`、`group`、`private`、`tips`、`steamId`、`appid`、`accessToken` 检查。默认要求已配置 Steam API Key，纯本地功能可设 `apiKey: false` |

### 指令和别名

在指令中填写 `name: '问候'` 和 `aliases: ['打招呼']`，就可以使用 `#问候` 或 `#打招呼`。帮助页只展示主指令 `#问候 昵称`。没有别名时可以省略 `aliases`。

主指令和别名都按字面匹配，检查重名时忽略大小写。扩展最外层的 `name` 用于设置和帮助分组，与指令名称相互独立。

### 指令参数

只需要一段文字时，使用 `args: '昵称'`。发送 `#问候 小叶 同学`，`ctx.args` 就是字符串 `'小叶 同学'`，其中的空格会保留。省略 `args` 声明时，指令不接受附加文字。

需要分别读取多个值时，按顺序把参数名写进数组。可以把下面的指令对象加入扩展的 `commands` 数组。

```js
{
  name: '约玩', // 主指令。
  aliases: ['约游戏'], // 别名使用相同的参数顺序。
  args: ['时间', '游戏名'], // 帮助页显示「#约玩 时间 游戏名」。
  desc: '生成一条游戏邀请', // 帮助页说明。
  cfg: {
    apiKey: false // 只拼接文字，无需访问 Steam。
  },
  run (e, { args }) {
    const [time, game] = args // 按声明顺序读取两个字符串。
    if (!time || !game) return '用法示例 #约玩 20:00 Left 4 Dead 2' // 自行检查必填项。
    return `${time} 一起玩《${game}》吧！` // 由主插件回复。
  }
}
```

| 消息 | `ctx.args` |
| --- | --- |
| `#约玩 20:00 Left 4 Dead 2` | `['20:00', 'Left 4 Dead 2']` |
| `#约游戏 “周五 晚上” 双人成行` | `['周五 晚上', '双人成行']` |
| `#约玩 20:00` | `['20:00']` |
| `#约玩` | `[]` |

数组模式按空白分隔参数，最后一项接收剩余整段文字。前面的参数含空格时，可用英文双引号、英文单引号或中文双引号包起来。参数值保持字符串类型，缺少的项不补位。没有输入时，字符串模式返回 `''`，数组模式返回 `[]`。

两种模式都可以通过 `ctx.rawArgs` 获取去掉首尾空白的整段参数，保留输入中的引号和内部空格。

### 指令前缀

在每条指令的 `cfg` 中设置 `steamPrefix`，同一条指令的别名沿用该选项。指令名和别名直接写文字，省略 `#` 和 `steam`，不含空白。

主插件的 `config/config/other.yaml` 中，`requireHashTag` 控制短指令、带 Steam 前缀的指令和别名是否必须带 `#`。默认值为 `false`，修改后重启生效。帮助页统一展示带 `#` 的写法。

| `cfg.steamPrefix` | `requireHashTag: true` | `requireHashTag: false` 额外支持 |
| --- | --- | --- |
| `true` | `#steam问候 小叶` | `steam问候 小叶` |
| `false` | `#问候 小叶` | `问候 小叶` |
| 省略 | `#问候 小叶`、`#steam问候 小叶` | `问候 小叶`、`steam问候 小叶` |

`steamPrefix` 只影响对应的 DLC 指令。修改设置仍使用主插件的 `#steam设置` 指令。

扩展名称、设置指令名需要避免与其他设置重名。加载器优先保留内置指令，再依次加载扩展。指令冲突、配置冲突、入口抛错或声明无效时跳过该扩展，并在日志里指出原因。

### 自定义正则

需要直接识别社区链接、紧贴指令的数字或多个捕获组时，给指令填写 `reg`。以下对象可以放入 `commands` 数组。

```js
{
  name: '社区链接识别', // 用作帮助标题，不参与正则匹配。
  reg: /steamcommunity\.com\/app\/(\d+)/i, // 第一个捕获组为 AppID。
  desc: '从 Steam 社区链接提取 AppID', // 显示在帮助页。
  cfg: {
    apiKey: false, // 只解析链接，不请求 Steam。
    permission: 'all', // 允许所有人触发。
    priority: 20 // 数字越小越早匹配。
  },
  run (e, { match }) {
    return 'AppID ' + match[1] // 例如 https://steamcommunity.com/app/730 中的 730。
  }
}
```

`reg` 直接匹配整条消息 `e.msg`，不会追加 `#`、`steam` 或参数规则。别名写进正则，不能同时声明 `aliases`。`ctx.match` 保留完整匹配、各个捕获组和命名分组。`rawArgs` 取第一组并去掉首尾空白，`args` 仍可用于拆分这一组。加载器去掉 `g` 和 `y` 标志，避免连续消息互相影响。需要保留主插件前缀规则时可用 `App.getReg('...')`。

### 权限和优先级

扩展顶层的 `cfg` 提供指令默认值，单条指令的 `cfg` 可以覆盖同名字段。设置 `cfg.permission` 后，主插件会在查 Steam 绑定、请求接口和调用处理函数前检查权限，帮助页也只显示当前用户能使用的指令。

| `permission` | 可以使用的人 |
| --- | --- |
| `'all'` | 所有人，默认值 |
| `'admin'` | 群管理员、群主、机器人主人 |
| `'owner'` | 群主、机器人主人 |
| `'master'` | 机器人主人 |

私聊中只有机器人主人能使用 `admin` 和 `owner` 指令。要限制为群消息，另加 `group: true`。权限检查只适用于指令，事件和定时任务由开发者决定处理范围。

需要再检查业务权限时，使用 `cfg.require` 指定[扩展权限](#扩展权限与凭据)。例如 `{ permission: 'admin', require: 'bound' }` 要求群管理员也已绑定账号。机器人主人也需要通过业务检查。

`cfg.priority` 接受有限数字，越小越先执行，可以用 `0`。未指定时沿用原生应用的 `priority` 或主插件的指令优先级。相同优先级的指令按声明顺序匹配。处理函数返回 `false` 时，框架继续尝试其他规则。应避免同名指令和完全相同的正则。不同正则也可能匹配同一条消息，例如商店链接已由内置游戏详情处理，编写自定义匹配时请留意优先级。

### 原生 App 写法

已有 `apps/` 模块可以沿用 `new App(appInfo, rule).create()`，保留原来的 `reg`、`fnc` 和 `cfg`。下面是一个完整的 `dlc/number/index.js`。

```js
import { App } from '#components' // 复用 Steam 插件的指令封装。

const appInfo = {
  id: 'number', // 应用标识，配置文件仍按 DLC 目录名命名。
  name: '数字工具', // 默认用作帮助分组和设置开关名。
  cfg: {
    apiKey: false, // 该应用默认无需 Steam API Key。
    permission: 'admin', // 默认只允许管理员及更高权限。
    priority: 15 // 应用内指令的默认优先级。
  }
}

const rule = {
  readNumber: {
    reg: App.getReg('读数字\\s*(\\d+)'), // 接受 #steam读数字42。
    title: '#steam读数字 数字', // 替代内部方法名，显示在帮助页。
    desc: '显示输入的数字', // 帮助说明。
    cfg: { permission: 'all', priority: 10 }, // 这条指令向所有人开放。
    fnc (e, { match, config }) {
      return config.label + match[1] // 原有参数和 DLC 上下文可以一起使用。
    }
  }
}

export const settings = {
  label: { key: '数字前缀', def: '数字为' } // 生成 dlc_number.yaml 中的 label 字段。
}

export const app = new App(appInfo, rule).create() // 导出主插件生成的应用类。
```

每个入口选择 `commands` 或 `app` 其中一种。原生写法可按上例用具名导出声明 `settings`、`cfg`、`tasks`、`events` 和生命周期函数，也可将这些选项放在默认导出的对象中。需要另起开关名时可以导出 `name`。未显式指定时，若应用名与已有设置同名，会自动在应用名前加 `DLC`。迁移时请调整相对导入路径，移除原有重复指令，把模块顶层的任务启动逻辑移到 `enable` 中。

### 定时任务和事件

没有指令的 DLC 也可以单独运行。以下入口统计群成员减少事件，定时输出汇总。

```js
let count = 0 // 只记录本次启用期间收到的事件数。

export default {
  name: '群事件计数', // 自动生成独立开关。
  settings: {
    interval: {
      key: '事件汇总间隔', // 通过 #steam设置事件汇总间隔10 修改。
      def: 5, // 单位为分钟。
      min: 0, // 设置为 0 暂停汇总，继续接收事件。
      integer: true // 该示例只接受整数分钟。
    }
  },
  enable () {
    count = 0 // 每次重新启用时清零。
  },
  events: [
    {
      event: 'notice.group.decrease', // 框架提供的 Bot 事件名。
      run (e, ctx) {
        if (e.group_id) count++ // 只统计带群号的事件。
      }
    }
  ],
  tasks: [
    {
      name: '输出事件汇总', // 在同一 DLC 内唯一，用于日志。
      cron: config => config.interval, // 配置变化时自动重新计算间隔。
      run ({ id, signal }) {
        if (signal.aborted) return // 停用后不再输出结果。
        console.log(id, '本次收到的退群事件数', count)
        count = 0 // 开始下一轮计数。
      }
    }
  ]
}
```

- `cron` 可以填正数分钟、cron 表达式（如 `'0 */5 * * * *'`），或同步读取配置并返回其中一种值的函数。返回 `0` 或 `false` 可暂停该任务。无效的时间或 cron 表达式会导致启动失败，并清理已注册的任务和监听。上一次执行未结束时跳过本次触发。
- `events` 使用宿主的 `Bot.on` 订阅，通过 `Bot.off` 或 `Bot.removeListener` 解绑。实际事件名以宿主为准。若宿主缺少订阅或解绑能力，声明事件的 DLC 会记录错误并跳过加载。事件处理函数需要发消息时请自行调用框架接口。
- 开关关闭后会停止调度、移除监听，并丢弃仍在执行的指令返回值和自动错误回复。重新启用也不会补发。扩展自行调用 `e.reply` 或其他发送接口前，请检查 `ctx.signal.aborted`。

### 生命周期

以下函数均可省略，支持 `async`。可以只提供启动钩子，不声明指令、任务或事件。

| 函数 | 调用时机 |
| --- | --- |
| `init(ctx)` | 加载后首次启用时执行一次。启动时已关闭的 DLC 会等到开启才初始化 |
| `enable(ctx)` | 每次启用时执行。完成后开始接收指令、事件和定时任务 |
| `onConfigChange(ctx, oldConfig)` | 启用期间有效配置发生变化时执行。`ctx.config` 是新值，第二个参数是旧值。开关切换由 `enable` 和 `disable` 处理 |
| `disable(ctx)` | 停用时先取消调度、解绑事件并中止本次 `signal`，再调用此函数清理自行创建的资源 |
| `destroy(ctx)` | 已初始化的 DLC 在卸载时执行。首次启动中途出错或 `init` 超时时也会在 `disable` 后调用，请兼容资源尚未全部创建的情况。宿主卸载通知依赖其 `addCleanup` 支持 |

生命周期、任务和事件共用 `ctx.id`、`ctx.config`、`ctx.signal`、`ctx.api`、`ctx.db`、`ctx.utils`、`ctx.Render`。`id` 是目录名。每次启用都会生成新的 `signal`，长期保存的回调应在 `enable` 中重新绑定。开关关闭时仍须导入入口以获取声明，请勿在模块顶层启动定时器或订阅事件。

### 设置类型

`key` 是 `#steam设置` 后面的名称，`def` 是默认值。类型由默认值推断。还可提供 `title` 作为显示标题，`desc` 作为设置说明。

```js
// 将下列配置声明放在扩展的导出对象中。
settings: {
  // 数字项，运行时读取 config.count。
  count: {
    key: '问候次数', // 设置指令中的名称。
    def: 1, // 默认问候一次。
    min: 1, // 允许的最小值，包含 1。
    max: 5, // 允许的最大值，包含 5。
    integer: true // 拒绝小数。
  },
  // 布尔项，运行时读取 config.nickname。
  nickname: {
    key: '问候昵称', // 使用 #steam设置问候昵称开启 或关闭。
    def: true // 默认开启。
  },
  // 字符串项，运行时读取 config.greeting。
  greeting: {
    key: '问候语', // 设置时在名称后附加新文字。
    def: '你好' // 默认使用的问候语。
  }
}
```

布尔值使用「开启」和「关闭」。数字可指定上下限，`integer: true` 表示仅允许整数。字符串会出现在设置页，请勿用来保存密钥。

### 复杂配置和敏感字段

```js
// 将以下字段放入 settings。
settings: {
  groups: { key: '问候群号', def: [] }, // 数组，群号建议使用字符串。
  style: { key: '问候样式', def: { size: 20 } }, // 对象，升级时整体保留用户填写的内容。
  mode: { key: '问候模式', def: '简短', options: ['简短', '完整'] }, // 字符串枚举。
  level: { key: '问候级别', def: 1, options: [1, 2, 4] }, // 数字枚举。
  token: { key: '问候凭据', def: '', sensitive: true } // 敏感字符串，默认值必须为空。
}
```

- 数组与对象可以在 YAML 中直接编写，聊天指令和锅巴面板使用 JSON。例如 `#steam设置问候群号["123","456"]` 或 `#steam设置问候样式{"size":28}`。设置页仅展示数量或配置状态。
- 枚举默认值必须包含在 `options` 中，所有选项的类型应一致。`#steam设置问候模式完整` 会生效，列表外的值会被拒绝。
- 敏感项只允许通过本地 YAML 或锅巴写入。面板使用掩码，未修改掩码时保留旧值，清空输入可删除原值。`ctx.config` 提供真实内容，YAML 仍为明文。不要在聊天、模板或日志中直接输出凭据。

### 指令运行

`run(e, ctx)` 支持同步或异步函数。返回文字、图片消息或消息数组会由主插件回复。自行调用 `e.reply` 后返回 `true` 可避免重复回复。仅限主人使用的指令可声明 `cfg: { permission: 'master' }`。

- `e` 为机器人消息事件，包含用户、群、机器人等信息。
- `ctx.args` 为字符串或字符串数组，`ctx.rawArgs` 为未拆分的参数文本，`ctx.config` 为当前扩展的配置。
- `ctx.api`、`ctx.db`、`ctx.utils` 和 `ctx.Render` 分别提供现有的 Steam 接口、数据库方法、工具和渲染器。
- `ctx.uid`、`ctx.nums` 与主插件一致。声明相应的 `cfg` 后还可使用 `ctx.steamId`、`ctx.appid` 等参数。

建议把网络和数据库操作放在指令、任务或事件的处理函数中，避免入口加载时发送消息、启动长任务或等待外部接口。

### 在指令外读取配置

在独立模块或定时任务中，可以通过 `Config.getDlcConfig('greeting')` 获取问候助手的当前配置。参数是 `dlc/` 下的目录名，省略 `dlc_` 和 `.yaml`。在 `run` 调用的辅助函数中，也可以直接传入本次指令的 `ctx.config`。

例如，在 `dlc/greeting/settings.js` 中定义一个函数。

```js
import { Config } from '#components' // 使用主插件提供的配置管理器。

export function getGreeting () {
  const config = Config.getDlcConfig('greeting') // 调用时读取，使用与 ctx.config 相同的校验和默认值。
  return config?.enabled ? config.greeting : '' // 未加载或已关闭时不发送问候。
}
```

其他文件可通过 `import { getGreeting } from './settings.js'` 导入并调用。DLC 注册前查询会返回 `undefined`，因此要在函数执行时读取，避免在模块顶层缓存结果。关闭 DLC 后仍能读取配置，独立任务应自行检查 `enabled`。

设置指令或锅巴保存后，下次调用就能读到新值。手动修改 YAML 时，热更新取决于主插件的 `watchFile` 设置。

## 服务与指令拦截

要统一修改已有功能，在扩展的 `enable(ctx)` 中注册一次即可。主插件和其他 DLC 仍按原来的方式调用 `api.ISteamUser.GetPlayerSummaries(...)`、`db.user.getBind(...)`、`Render.render(...)` 等方法。即使在扩展启用前已经解构了这些函数，后续调用也会经过已启用的增强。

| 目标 | 常用名称 | 适用场景 |
| --- | --- | --- |
| Steam 接口 | `api.ISteamUser.GetPlayerSummaries`、`api.store.search` | 调整公开接口的输入或结果 |
| 请求与工具 | `utils.request.get`、`utils.bot.getUserName`、`utils.steam.getSteamId` | 公开请求、群昵称、账号格式转换 |
| 数据库与缓存 | `db.user.getBind`、`db.push.set`、`db.pushState.readMany`、`cache.get` | 业务数据和缓存实现 |
| 图片 | `render`、`assets.download`、`canvas.sheet.render` | 处理渲染和下载。只改样式时建议用[界面主题](#界面主题) |
| 推送 | `push.play`、`push.userInventory`、`push.userWishlist`、`push.priceChange`、`push.sendCard` | 手动与定时检查、卡片发送 |
| 指令 | `command.bind`、`command.bind.unbind`、`command.dlc.greeting.问候` | 在已通过分发检查的指令上追加逻辑 |
| 绑定流程 | `ctx.hook('binding.verify', fn)` | 获得已解析的 SteamID，在写入前验证账号归属 |

名称区分大小写。可在 `ctx.services('api.ISteamUser')` 查看实际注册的名称、类型、提供者、同步要求、保护状态、增强顺序、调用次数、失败次数和累计毫秒数。返回值只包含元数据。服务覆盖主插件公开入口和表中所列的直接调用点，模块内部的私有函数、宿主全局对象及任意源码文件没有自动拦截。

### 注册和使用服务

在 `dlc/labels/index.js` 注册一个供其他扩展调用的服务。函数、含方法的对象和类实例均可使用。类方法保留原有的 `this`。

```js
export default {
  name: '玩家标签',
  enable (ctx) {
    ctx.provide('labels', {
      player (name) { return name.trim() || '匿名玩家' } // 集中处理空昵称。
    })
  }
}
```

在另一个目录的 `index.js` 使用它。依赖关系按 DLC 目录名声明，服务名由提供者决定。

```js
export default {
  name: '标签查询',
  dependencies: ['labels'], // 先启动服务提供者，提供者停用时自动等待。
  commands: [{
    name: '玩家标签', args: '昵称', cfg: { apiKey: false },
    run (e, ctx) {
      return ctx.use('labels').player(ctx.args) // 也可以取出 ctx.use('labels.player')。
    }
  }]
}
```

- `ctx.use(name)` 返回已启用的服务或方法，找不到时返回 `undefined`。可选依赖用 `ctx.has(name)` 判断。调用已有的 `ctx.api`、`ctx.utils`、`ctx.db`、`ctx.cache`、`ctx.Render` 或直接导入公开模块均可。
- `ctx.provide(name, value, { intercept: false })` 注册可调用、不可拦截的服务。该选项适用于对象的所有方法。只公开调用方需要的函数，闭包中的私有操作不要放入服务对象。
- 同名服务不能重复注册。要改变现有方法，请使用增强或替换。依赖其他 DLC 的具体方法时请声明 `dependencies`，确保注册时目标已存在。
- 服务在启动完成后对外可用。每次启用都会重新执行 `enable`，停用、卸载、重载和启动失败会自动注销本轮服务及拦截器。不要把长期注册放在仅首次执行的 `init` 或每次执行的指令中。
- 需要随面板设置变化的值可在处理器中用 `Config.getDlcConfig(ctx.id)` 读取。处理耗时操作时请检查 `ctx.signal`。扩展自建的连接、定时器等资源仍由扩展自行关闭。

### 增强已有方法

下面的扩展给玩家资料补上缺省昵称。只处理公开资料的结果，原有分批查询和返回顺序保持不变。

```js
export default {
  name: '玩家昵称补全',
  enable (ctx) {
    ctx.extend('api.ISteamUser.GetPlayerSummaries', async (next, ids) => {
      const players = await next(ids) // 调用下一层，最终到达原实现或替换实现。
      return players.map(p => p.personaname ? p : { ...p, personaname: '匿名玩家' })
    }, { priority: 50 })
  }
}
```

| 注册方式 | 处理器与返回值 |
| --- | --- |
| `ctx.before(name, fn, options)` | `fn(...args)` 返回 `undefined` 继续。其余值会直接作为本次结果，包括 `false`、`0` 和空字符串 |
| `ctx.after(name, fn, options)` | 下游成功后执行 `fn(result, ...args)`，返回 `undefined` 保留原结果 |
| `ctx.extend(name, fn, options)` | `fn(next, ...args)` 可调整参数、加工结果或提前返回。用 `next()` 沿用本次参数，或用 `next(...newArgs)` 传入完整的新参数 |
| `ctx.replace(name, implementation)` | 提供新的最终实现。按方法精确替换，不支持通配符。同一方法已有替换时注册失败，已有增强仍然有效 |
| `ctx.hook(name, fn, options)` | 订阅已声明的流程事件，见[绑定验证](#在写入前验证绑定)和[账号与推送事件](#账号与推送事件) |

- 上述方法都返回撤销函数，可提前调用。普通函数可通过 `this.name` 读取命中的完整名称，通过 `this.signal` 读取本次启用信号。
- `options.priority` 默认 `100`，数字越小越先进入，同值按 DLC 目录名排序，同一扩展再按注册顺序执行。进入时先执行外层的前置处理，返回时后置处理逆序执行。替换始终处在最内层。
- `next` 只能在当前调用中执行一次。请返回或等待它的结果。增强内直接调用同一个服务会触发递归保护。出现异常时不会自动重放写入、推送等操作。
- 保持原方法的参数和返回类型。标有 `sync: true` 的方法必须使用同步处理器，通配符命中同步方法时也适用。异步查询可以等待 `next()`，同步方法直接返回 `next()` 的结果。

### 拦截现有指令

同一模块的主指令直接使用模块名，只有其他操作才追加处理函数名。例如 `command.bind` 表示绑定和切换，`command.bind.unbind` 表示解绑，`command.bind.getBindImg` 表示查看绑定图片。使用 `command.bind.*` 同时匹配主指令和所有子指令，`command.*` 匹配全部允许拦截的指令。只支持在末尾写 `.*`。

DLC 指令使用 `command.dlc.<目录名>.<声明名>`。别名和优先级分组沿用同一个名称，调整声明顺序不会改变目标。名称含点号、星号或百分号时，请直接复制服务列表显示的名称。

```js
export default {
  name: '群内绑定提醒',
  enable (ctx) {
    ctx.before('command.bind', (e, options) => {
      // 群里仍可查看账号列表，带数字的绑定操作要求改用私聊。
      if (e.group_id && options.nums.length) return '请私聊机器人绑定 Steam 账号'
    })
  }
}
```

- 拦截发生在启用状态、权限、API Key、防重复、群聊或私聊限制、指令参数及登录要求检查之后。处理器接收 `(e, options)`，其中有 `uid`、`nums` 及规则要求的参数。DLC 自己的 `ctx.args` 和 `ctx.match` 仍由其 `run` 入口解析。
- 返回文字或图片使用原回复流程。已自行回复时返回 `true`。请用 `next()` 继续，不要更换已校验的事件。指令只能经过框架分发，`ctx.use('command.bind')` 不提供执行函数。
- 管理、设置、接口调试、需要 `cfg.accessToken` 的指令均跳过通用拦截。DLC 还可用 `cfg: { intercept: false }` 保护自己的全部指令或单条指令。涉及凭据的接口和底层 SQL 操作也有保护。**这些限制无法隔离同进程代码，请只安装可信 DLC。**

### 在写入前验证绑定

下方示例演示如何消费一个已有的验证结果。它要求当前用户与目标 SteamID 同时匹配，启用后没有有效记录的用户将无法新增绑定。请在**同一个 DLC** 的可信回调中完成身份验证后再写入对应的短期记录。示例未实现 OpenID 登录或回调服务器。

```js
export default {
  name: '绑定验证',
  enable (ctx) {
    ctx.hook('binding.verify', async ({ action, uid, steamId }) => {
      if (action !== 'bind') return // 允许切换已绑定账号。
      const key = 'verified:' + JSON.stringify([String(uid), steamId])
      if (await ctx.cache.get(key) !== '1') return '请先完成账号验证，再重新发送绑定指令'
    })
  }
}
```

- 目标解析、所有权和强制解绑权限检查先执行。事件提供只读的 `{ action, uid, userId, steamId, botId, groupId, force }`。其中 `userId` 是操作者，`uid` 是目标用户，`action` 为 `bind`、`switch` 或 `unbind`。
- 新增和切换依次执行 `binding.before`、`binding.verify`、原写入、`binding.after`。解绑依次执行 `binding.beforeUnbind`、原删除、`binding.afterUnbind`。查看列表、无效输入、无权操作不会触发写入事件。
- 前置事件返回 `undefined` 或 `true` 时继续验证，返回提示文字或 `false` 时终止写入。后置事件用于通知，其返回值被忽略，异常不会撤销已完成的写入。直接调用数据库方法不会触发上述指令事件。需要同时覆盖后台和直接调用 `db.user.del` 的场景时，请用下方的 `binding.removed`。

### 扩展权限与凭据

`cfg.permission` 检查机器人角色，`cfg.require` 检查发指令的人是否满足扩展定义的条件。下面的示例可保存到 `dlc/reading/index.js`。未绑定的用户在帮助中看不到这条指令，直接发送时会收到绑定提示。

```js
export default {
  name: '玩家读书会',
  enable (ctx) {
    // 只查本地绑定，帮助页也会使用这项检查。
    ctx.provide('permission.bound', async ({ userId }) =>
      !!await ctx.db.user.getBind(userId) || '请先绑定 Steam 账号')
  },
  commands: [{
    name: '本周书单',
    cfg: { apiKey: false, require: 'bound' },
    desc: '查看读书会推荐',
    run () { return '本周推荐《游戏设计艺术》' }
  }]
}
```

- `permission.<名称>` 只接受函数。名称可用英文字母、数字、下划线和短横线。同一名称只能有一个提供者。函数收到 `{ userId, steamId }`，只有返回 `true` 才允许执行。非空字符串作为拒绝提示，其他返回值、异常和服务缺失均拒绝。
- 指令和帮助页只传发起人的 `userId`。帮助页每次生成时，同一项权限只查一次。检查应当只读，避免在这里刷新凭据或发送消息。
- 要单独核验指定账号，调用 `await ctx.checkPermission('bound', userId, steamId)`。先判断结果的 `allowed`，拒绝时可回复 `message`。调用方仍须验证目标账号归属。不要只判断返回对象是否存在。
- 主插件的库存、愿望单和降价订阅设置为 `1` 时，会在开启前检查 `permission.login`，退订跳过检查。`2` 允许所有用户订阅，`0` 关闭该功能。
- 授权扩展用 `ctx.provide('credential.steam', session)` 注册会话函数。`session(userId, steamId, mode)` 成功时返回 `{ success: true, steamId, cookie, accessToken, signal }`，失败时返回 `{ success: false, message }`。`steamId` 未指定时应查本人的当前绑定，返回的 `signal` 应在退出、解绑、停用时中止。只需要 Cookie 的请求可省略 `accessToken`。
- 使用方沿用 `cfg.accessToken: true` 或 `cfg.accessToken: 'cookie'`。帮助页仅在已注册凭据服务且通过 `permission.login` 检查时展示这类指令，实际执行时才以发起人身份获取会话，@ 他人不会切换授权。指令可用 `ctx.steamId`、`ctx.cookie`、`ctx.authSignal`，需要令牌时还可用 `ctx.accessToken`。保留了 `utils.steam.getAccessToken(userId, steamId, mode)` 调用方式。
- `permission.*` 和 `credential.*` 都禁止拦截和替换。`ctx.use`、`ctx.has` 不提供凭据服务。请勿将凭据传给图片、帮助、事件、其他服务或日志。以上约束不提供进程隔离。

### 请求取消

DLC 指令内的 `ctx.api` 和 `ctx.utils.request` 请求会跟随本轮启用信号和指令授权信号取消。定时任务和自定义的多步流程可用 `ctx.withRequestSignal(signal, run)` 追加一项取消条件。内层保留外层信号，互不相关的并发任务各自独立。

例如在 `run` 中调用 `await ctx.withRequestSignal(AbortSignal.timeout(5000), () => ctx.api.ISteamUser.GetPlayerSummaries([ctx.steamId]))`。直接用 `fetch` 或第三方客户端时，将回调收到的合并信号传给客户端。取消无法撤回已经提交到服务器的操作。

### 账号与推送事件

在 `enable(ctx)` 中通过 `ctx.hook(name, fn, { priority: 100 })` 注册。以下事件会收集多个扩展的结果，某个处理器返回或报错不会阻止其他处理器。结果按优先级从小到大排列，同值按目录名排序。处理器返回 `undefined` 跳过本次展示。停用、热重载及启动失败都会自动移除注册，也可以调用注册时返回的撤销函数。扩展停用后，主插件会停止等待它的权限检查和事件结果。处理器需要自行监听 `ctx.signal` 来中止正在进行的外部操作。

| 事件 | 接收的数据 | 处理方式 |
| --- | --- | --- |
| `binding.badges` | `{ userId, steamIds }` | 返回 `{ steamIds, label, icon }`，只标注对应账号。多个标记命中同一账号时取第一项，建议标签不超过四个汉字 |
| `binding.removed` | `{ userId, steamId }` | `db.user.del` 真正删除账号且最外层事务提交后通知。回滚或没有删除记录时不触发。同步清理内存、取消请求，数据库不会等待异步操作 |
| `stats.user` | `{}` | 返回 `{ label, value }` 为用户统计追加一行，`value` 是安全整数 |
| `push.list` | `{ groupId }` | 返回 `{ title, icon, rows }` 添加订阅分区。每条记录需要 `groupId`、`userId`、`steamId`、`botId`。只展示本群数据，按 SteamID 去重，每区单独使用 `hiddenLength` |
| `push.run` | `{}` | 主动推送时返回 `{ name, success }`。关闭的任务不返回结果。与定时任务共用同一执行函数和防重入检查 |

下方示例可放到 `dlc/game-notes/index.js`，用两条群指令维护一份订阅名单，发送 `#steam推送列表` 即可看到分区。示例只管理订阅，不会自动发送群消息。

```js
export default {
  name: '游戏笔记',
  cfg: { apiKey: false, group: true },
  enable (ctx) {
    // 分区只需要当前群的订阅。昵称、头像和展示上限由主插件处理。
    ctx.hook('push.list', async ({ groupId }) => ({
      title: '游戏笔记', icon: 'box',
      rows: await ctx.db.subscription.getAllByGroupId(ctx.id, groupId)
    }))
  },
  commands: [{
    name: '订阅笔记', aliases: ['取消笔记'], desc: '订阅或取消本群的游戏笔记',
    async run (e, ctx) {
      // 只允许操作本人的当前绑定。频道使用目录名，避免与其他扩展重名。
      const id = await ctx.db.user.getBind(e.user_id)
      if (!id) return '请先绑定 Steam 账号'
      const args = [ctx.id, e.user_id, id, e.self_id, e.group_id]
      if (e.msg.includes('取消笔记')) {
        await ctx.db.subscription.del(...args)
        return '已取消笔记订阅'
      }
      const group = ctx.utils.bot.checkGroup(e.group_id)
      if (!group.success) return group.message
      await ctx.db.subscription.add(...args)
      return '已订阅游戏笔记'
    }
  }]
}
```

`ctx.db.subscription` 按频道保存订阅。频道全局共享，建议用 `ctx.id` 或 `ctx.id + '.notes'`。可用 1～100 个英文字母、数字、点、下划线和短横线。更改频道名会切换到另一份名单。

| 方法 | 用途 |
| --- | --- |
| `add(channel, userId, steamId, botId, groupId, tx?)` | 添加一条订阅，重复调用返回原记录 |
| `del(channel, userId, steamId, botId, groupId, tx?)` | 精确退订，返回删除条数 |
| `getAllByGroupId(channel, groupId)` | 查询本群的订阅管理列表 |
| `getAll(channel, filter = true)` | 定时发送前取名单，默认应用群和机器人黑白名单 |

停用扩展后名单仍保留，列表分区和手动任务会消失。主插件在解绑时清理对应账号的各频道订阅，在退群清理时只删除该用户在当前群的订阅。若扩展另建业务表，请用外键和事务维护数据一致性。

对于按时间推送新增游戏的频道，可调用 `ctx.use('push.timedGames')(rows, prefix, card, getItems, getGames, ctx.signal)`。`prefix` 需包含扩展名和频道并保持不变。`card` 可传 `{ kind: 'notes', title: '游戏笔记', icon: 'box', label: '新增笔记' }`。`getItems(row)` 按账号返回带有 `time`（Unix 秒）的完整列表，`getGames(items)` 为增量项补上 `name`、`image` 并保留 `time`。只传 `desc` 时显示一行，另传 `detail` 时显示两行。首次成功读取只记录时间，后续按订阅分别记录失败重试进度。

### 替换缓存

排行榜和 DLC 临时数据默认使用进程内缓存。通过 `ctx.extend('cache.get', fn)`、`ctx.extend('cache.set', fn)` 可以增强单个操作。`ctx.replace('cache', client)` 用于替换整组方法，需实现[内存缓存](#内存缓存)中列出的全部方法。缺少方法或发生冲突时整组替换撤销。替换实现收到带前缀的完整键，不能再次调用相同的 `ctx.cache` 方法，否则会触发递归保护。

推送进度、节流和失败重试记录由 `db.pushState` 保存到 SQLite，API 调用次数由 `db.apiUsage` 按日和接口汇总。切换缓存不会覆盖这些数据。API Key 的分配和限流在进程内处理，密钥不会进入缓存服务。

需要增强推送进度时，可使用 `db.pushState.get`、`set`、`del`、`readMany`、`writeMany`。批量方法接受键数组或 `[[键, 字符串值], …]`，读取结果与输入顺序一致，缺失时为 `null`。写入方法的最后一个可选参数为有效秒数。原来的 `models/task/cache.js` 批量调用入口仍可用。申请独立的持久存储时请使用下方的扩展表。

## 数据库和缓存

`ctx.db` 使用主插件的 `node:sqlite` 工作线程。`db.user.getBind(userId)`、`db.push` 等业务方法继续可用。自建表通过 SQL 读写，旧版的 `db.define`、`db.DataTypes`、`db.base` 和模型方法已移除。请先将主插件更新到对应版本，再加载新版扩展。

| 调用 | 返回值 |
| --- | --- |
| `db.table('notes')` | 带有当前扩展前缀的表名，沿用原目录名即可访问已有表 |
| `await db.run(sql, params)` | 写入结果，含 `changes` 和 `lastInsertRowid` |
| `await db.get(sql, params)` | 查询首行，未命中时为 `undefined` |
| `await db.all(sql, params)` | 所有行组成的数组，无记录时为 `[]` |
| `await db.transaction(async tx => …)` | 提交后返回回调的结果，抛错时回滚 |
| `await db.migrate(version, async tx => …)` | 执行成功返回 `true`，版本已完成返回 `false` |

将下面的 `init` 添加到入口对象中。`db.table` 接收以英文字母开头、只含字母、数字和下划线的短名。返回的表名可能包含连字符，SQL 中要加双引号。只把程序确定的表名插入 SQL，用户输入一律用参数绑定。

```js
async init ({ db }) {
  const notes = db.table('notes')
  // 第一个版本创建表，保留原有记录。
  await db.migrate(1, async tx => {
    await tx.run(`CREATE TABLE IF NOT EXISTS "${notes}" (
      id INTEGER PRIMARY KEY, text TEXT NOT NULL
    )`)
  })

  // 第二个版本为历史记录补上默认值。
  await db.migrate(2, async tx => {
    await tx.run(`ALTER TABLE "${notes}" ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0`)
  })
}
```

每个扩展按目录名独立记录版本，从 1 开始连续递增。原有迁移版本和表名沿用，保留已执行的步骤，缺少中间版本会报错。每一步的表结构和版本号一起提交，失败后可重试。重载旧代码不会撤销成功的迁移。

在指令中，可以把写入和查询放进同一个事务。下面的 `text` 来自指令参数。

```js
const notes = ctx.db.table('notes')
const note = await ctx.db.transaction(async tx => {
  const { lastInsertRowid } = await tx.run(`INSERT INTO "${notes}" (text) VALUES (?)`, [text])
  return tx.get(`SELECT * FROM "${notes}" WHERE id = ?`, [lastInsertRowid])
})
```

- 每次调用只执行一条 SQL。`params` 可省略，也可传入 `?` 对应的数组或命名参数对象，如 `db.get('SELECT $id AS id', { $id: steamId })`。SteamID 请始终使用字符串。原生查询返回 SQLite 的列值，布尔值为 `0` 或 `1`，JSON 列需要自行解析。
- `tx` 提供 `run`、`get`、`all`，迁移还提供 `tx.table`。事务中的主插件业务方法自动加入当前事务，嵌套事务使用保存点。一条查询失败会中止所在事务。请等待每次操作完成，回调结束后不要复用 `tx`，不要手写 `BEGIN` 或 `COMMIT`。
- 事务期间，其他数据库操作会排队等待。先完成网络请求，再进入短事务。回调超过扩展的 `timeout` 时会触发回滚。表名前缀是命名约定，扩展有权访问同一数据库，请只安装可信代码。

### 内存缓存

`ctx.cache` 与 `ctx.use('cache')` 是同一个对象。旧扩展中用 `ctx.redis` 读写临时数据的地方可改用 `ctx.cache`，按原来的方式等待返回值。每个键自动加上 `steam-plugin:dlc:<目录名>:` 前缀，`ctx.cache.key(name)` 可以查看完整键名，调用其他方法时仍传短名。

```js
const cache = ctx.use('cache') // 也可直接使用 ctx.cache。
await cache.set('count', '1', { EX: 3600 }) // 保存一小时，有效期单位为秒。
const count = await cache.incr('count') // 返回数字 2，保留原有效期。
const text = await cache.get('count') // 返回字符串 '2'，未命中时返回 null。
await cache.del('count') // 只删除当前扩展的这条记录。
```

| 用途 | 方法 |
| --- | --- |
| 单键读写 | `get(key)`、`set(key, value, { EX: 秒数 })`、`setEx(key, 秒数, value)`、`del(key)`、`exists(key)`。有效期可省略，也可用 `PX` 指定毫秒 |
| 有效期 | `expire(key, 秒数)`、`ttl(key)`。后者返回剩余秒数，未设有效期返回 `-1`，键不存在返回 `-2` |
| 整数计数 | `incr(key)`、`incrBy(key, 数量)`、`decr(key)` |
| 字段读写 | `hGet(key, field)`、`hSet(key, field, value)`、`hDel(key, field)`、`hGetAll(key)` |

默认缓存由所有扩展和排行榜共用，最多 2048 条、键值内容合计 16 MiB。达到上限时优先淘汰最久未使用的条目，重启后清空。需要跨重启保留的数据请使用 `ctx.db` 和独立表。不要将令牌、Cookie 或密钥放进可拦截的缓存。

### 可选的外部服务

主插件不连接 Redis，也不提供 Redis 客户端。旧缓存不会自动导入。确实需要 Redis 的 DLC 可以自己管理依赖和连接，在 `enable(ctx)` 里用 `ctx.provide('redis', …)` 注册所需方法，停用时自行关闭连接。其他扩展用 `ctx.has('redis')` 检查、用 `ctx.use('redis')` 调用。必须依赖时请在 `dependencies` 声明提供者的目录名。自定义服务不会自动替换 `cache`，键的隔离由提供者负责。

## 界面主题

通过 `templates` 替换内置图片或[其他 DLC 开放的图片](#跨-dlc-主题)。用户仍然发送原来的指令，原功能继续负责权限、账号、数据查询、展示上限和消息发送。只声明要修改的界面即可，纯主题可以省略 `commands`、任务和启动钩子。

### 最小主题示例

下面的主题把 `#steam状态` 换成一张静态名片。创建 `dlc/pocket/index.js`，再从后面两个模板中任选一个或同时放入。

```js
export default {
  name: '掌上名片',
  templatePriority: 100, // 同一界面数字小的优先，可在安装后调整。
  templates: { status: 'profile/card' }, // 查找 resources/profile/card.html 或 card.canvas.js。
  settings: {
    accent: { key: '名片颜色', def: '薄荷', options: ['薄荷', '晚霞'] }
  }
}
```

**Puppeteer** 使用 `dlc/pocket/resources/profile/card.html`。昵称和游戏名使用模板引擎的转义输出。

```html
<style>
  #container { box-sizing:border-box; width:640px; height:244px; padding:32px 36px;
    background:#172337; color:#fff; font:22px/1.5 sans-serif }
  #container div { overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
  .tag { font-weight:bold; font-size:18px; letter-spacing:2px }
  .name { font-weight:bold; font-size:38px; margin:12px 0 6px }
  .code { color:#afbed3; font-size:18px; margin-top:14px }
</style>
<main id="container">
  <div class="tag" style="color:{{theme.config.accent === '晚霞' ? '#ffb499' : '#83e4ca'}}">STEAM　/　玩家名片</div>
  <div class="name">{{name}}</div>
  <div>{{if gameName}}正在玩　{{gameName}}{{else}}{{status}}{{/if}}</div>
  <div class="code">好友码　{{friendCode}}</div>
</main>
```

**Canvas** 使用 `dlc/pocket/resources/profile/card.canvas.js`。可返回图片 Buffer 或图片消息。长时间下载请传入 `ctx.signal`。

```js
import { createCanvas } from '@napi-rs/canvas'

export function render ({ name, status, gameName, friendCode, theme }) {
  const canvas = createCanvas(640, 244)
  const pen = canvas.getContext('2d')
  pen.fillStyle = '#172337'
  pen.fillRect(0, 0, 640, 244)
  const line = (value, y, font, color = '#fff') => {
    pen.fillStyle = color
    pen.font = font
    pen.fillText(value, 36, y, 568)
  }
  const accent = theme.config.accent === '晚霞' ? '#ffb499' : '#83e4ca'
  line('STEAM　/　玩家名片', 53, '18px Bold', accent)
  line(name, 113, '38px Bold')
  line(gameName ? '正在玩　' + gameName : status, 159, '22px MiSans')
  line('好友码　' + friendCode, 202, '18px MiSans', '#afbed3')
  return canvas.toBuffer('image/png')
}
```

主人发送 `#steam加载DLC pocket`，然后用 `#steam状态` 查看效果。发送 `#steam设置名片颜色晚霞` 调色，`#steam设置掌上名片主题优先级20` 调整优先级。修改代码后用 `#steam重载DLC pocket`。发送 `#steam停用DLC pocket` 即可让出状态图。没有其他主题时，恢复内置状态图及原有的 GIF 设置。

### 界面名和模板数据

`templates` 的键可使用下表的界面名，也支持对应的内置路径。例如 `{ 'help/index': 'book', 'inventory/gallery': 'library', 'push/index': 'news' }`。值为当前 DLC 的 `resources/` 下不含后缀的文件名，目录之间用 `/` 分隔。路径各段仅允许英文字母、数字、下划线和短横线。加载时会检查模板文件、重复别名和未知界面。

| 界面名 | 内置路径 | 可用数据 |
| --- | --- | --- |
| `help` | `help/index` | `helpGroup` 只保留可见分组，每组的 `list` 包含 `title` 和 `desc`，另有 `sheet` |
| `settings`、`version` | `setting/index`、`help/version-info` | `sheet`，设置页只提供已脱敏的展示内容 |
| `status` | `info/index` | `name`、`qqName`、`status`、`gameName`、`richPresence`、`avatar`、`background`、`backgroundWebm`、`toGif` 等。`richPresence` 为游戏内活动文案，无可见信息时为空字符串。自定义动图需由主题生成 |
| `inventory` | `inventory/gallery` | 个人、家庭和私密库存共用。提供 `username`、`games`、`columns`、`rows`、`count`、`hidden` 等 |
| `poster`、`list` | `inventory/image`、`inventory/index` | 库存海报和通用列表提供 `sheet`，海报还提供 `data` 游戏数组 |
| `recent`、`wishlist` | `inventory/recent`、`inventory/wishlist` | 用户名、`games`、`count`、`layout`。降价推送列表可单独指定 `price-watch` |
| `push` | `push/index` | `card`、`layout`，按 `card.kind` 区分好友动态、降价或新增游戏 |
| `group` | `group/index` | `page`、`layout`。群友状态、在玩什么、群统计可分别指定 `group-status`、`group-playing`、`group-stats` |
| `store` | `store/index` | 搜索结果有 `games`，游戏详情有 `game`。可分别指定 `search`、`detail` |
| `charts`、`discounts`、`achievement` | `charts/index`、`discounts/index`、`achievement/index` | 排行榜、商店分区、成就和统计的原展示数据及 `layout` |
| `bindings`、`subscriptions`、`api-stats` | 按界面名指定 | 绑定账号、推送列表、API 统计的 `sheet` |
| `roll`、`discovery`、`cart`、`client` | 按界面名指定 | 随机游戏、探索队列、购物车、客户端列表的 `sheet` |
| `reviews`、`online`、`store-pack`、`split-fiction` | 按界面名指定 | 玩家评测、在线人数、礼包与捆绑包、双影奇境存档的 `sheet` |

两端都能读取 `theme.id`（目录名）、`theme.target`（实际界面名）和 `theme.config`（本主题声明的非敏感设置）。Canvas 的 `ctx.config` 仍包含本扩展的完整配置，请勿将敏感字段写入图片、模板或日志。

`sheet` 包含 `width`、`height`、`background`、`panels`、`images` 和 `items`。主题收到独立副本，可以改色、调整位置或替换内容，再用 `ctx.Render.render('common/sheet', { sheet }, { signal: ctx.signal })` 绘制。主题内部再次调用内置渲染器会直接走原版，避免循环。绘制元素的字段见 [Sheet](../models/pictures/sheet.js)，各页面的主题名、布局和绘制函数见[内置页面列表](../models/pictures/pages.js)。

### 跨 DLC 主题

业务 DLC 通过 `themePages` 开放本地页面。主题 DLC 在 `templates` 中使用 `dlc/<业务 DLC 目录名>/<页面路径>` 精确匹配。页面路径与 `ctx.render()` 的第一个参数相同，可以嵌套目录，省略 `resources/` 和文件后缀。

**业务 DLC**　在 `dlc/notebook/index.js` 中开放游戏便签。原指令和本地模板仍然可用。

```js
export default {
  name: '游戏笔记',
  themePages: { 'game/card': ['title', 'tag'] }, // 只向主题提供这两个字段。
  commands: [{
    name: '游戏便签',
    args: '游戏名',
    cfg: { apiKey: false, steamPrefix: true },
    run (e, ctx) {
      return ctx.render('game/card', {
        title: ctx.args || '未命名游戏', tag: '想玩', footer: '我的游戏便签'
      })
    }
  }]
}
```

在 `dlc/notebook/resources/game/card.html` 中保留原图。没有匹配的主题或主题失败时会使用它。

```html
<main id="container" style="width:360px;padding:20px;background:#fff7e5">
  <b>{{tag}} · {{title}}</b>
  <div>{{footer}}</div>
</main>
```

**主题 DLC**　在 `dlc/mint/index.js` 中声明要覆盖的页面。值 `note` 指向主题自己的 `resources/` 目录。

```js
export default {
  name: '薄荷便签',
  templates: { 'dlc/notebook/game/card': 'note' }
}
```

创建 `dlc/mint/resources/note.html` 或 `dlc/mint/resources/note.canvas.js`，也可以同时提供。两端读取相同的公开字段。

```html
<main id="container" style="width:360px;padding:24px;background:#e1f6ec;color:#175447">
  <div style="line-height:24px">{{tag}}</div>
  <div style="font:bold 24px/40px sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{{title}}</div>
</main>
```

```js
import { createCanvas } from '@napi-rs/canvas'

export function render ({ title, tag }) {
  const canvas = createCanvas(408, 112)
  const pen = canvas.getContext('2d')
  pen.fillStyle = '#e1f6ec'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.fillStyle = '#175447'
  pen.font = '16px MiSans'
  pen.fillText(tag, 24, 42, 360)
  pen.font = '24px Bold'
  pen.fillText(title, 24, 77, 360)
  return canvas.toBuffer('image/png')
}
```

主人依次发送 `#steam加载DLC notebook`、`#steam加载DLC mint`。发送 `#steam游戏便签 星露谷物语` 查看薄荷主题，再发送 `#steam停用DLC mint` 并重复原指令，即可看到带页脚的原图。

- 发送 `#steamDLC详情 notebook` 查看可用的完整页面名。主题可以先安装，目标 DLC 未安装或没有开放对应页面时，该条声明不会生效。无需添加 `dependencies`。
- `themePages` 只影响 `ctx.render()`。未列出的页面保持原样。`[]` 允许替换静态页面，不传业务字段。修改声明后重载对应 DLC。通过 `ctx.Render.render()` 复用内置界面时仍按内置界面名匹配。
- 主题收到公开字段的独立副本。示例中的 `footer` 只留给原图。`theme.target` 是 `dlc/notebook/game/card`，`theme.id` 是 `mint`，`theme.config` 和 Canvas 的 `ctx` 均属于主题 DLC。
- 公开字段按顶层名称选取。加载时会拒绝 `config`、`theme` 等保留字段、常见凭据字段及本 DLC 标为 `sensitive` 的同名配置项。公开的嵌套对象中出现 `accessToken`、`refresh_token`、`cookie` 等凭据字段时，本次回退原图。
- 字段名检查无法识别所有敏感信息。请先整理展示数据，避免传入原始接口响应或完整配置。登录二维码等敏感页面请保持私有。DLC 共享机器人进程，只安装可信来源的代码。

### 主题切换和回退

- 先匹配具体页面，例如 `search`，再匹配整类页面，例如 `store`。同一界面按 `templatePriority` 从小到大选择，同值按目录名排序。该设置独立于指令的 `cfg.priority`。
- 声明主题后会自动生成 `templatePriority` 配置，默认 100，可用设置指令、锅巴或 YAML 调整。该字段和 `enabled` 留给主插件管理。通过 `#steamDLC详情 目录名` 查看声明的界面、优先级和渲染耗时。
- 单引擎主题直接使用现有模板。双引擎主题遵循主插件的图片设置，浏览器失败先试同主题 Canvas。若主题仍失败、超时或被停用，本次改用原图（主插件内置模板或业务 DLC 自带模板），避免连续尝试多个主题。下一次请求会重新匹配已启用且依赖就绪的主题。
- 主题使用扩展的 `timeout`（默认 10 秒），与原图共用 30 秒总时限，预留至少 12 秒给原图。剩余时间不足时跳过主题。

## 渲染图片

### 自动定位本地模板

在扩展内使用 `ctx.render('card', data)`，加载器会在当前扩展的 `resources/` 下寻找 `card.html` 和 `card.canvas.js`。两种模板同时存在时沿用 `#steam设置图片1` 或 `#steam设置图片2`，只有一种时直接使用已有模板。嵌套目录可以写成 `ctx.render('report/card', data)`。

提供两种模板时，Puppeteer 截图失败或超时会自动调用同名 Canvas 模板。两次尝试共用 30 秒。Canvas 模板里的 `ctx.signal` 会在渲染超时或 DLC 停用时取消，可传给 `fetch` 等支持取消的操作。

```js
// 放入 commands 数组，复用问候助手的 greeting 设置。
{
  name: '问候卡片', // 发送 #问候卡片 小叶。
  args: '昵称', // 接收一段文字。
  cfg: { apiKey: false }, // 本地出图无需 API Key。
  run (e, ctx) {
    return ctx.render('card', { text: ctx.config.greeting + '，' + (ctx.args || '朋友') })
  }
}
```

HTML 模板可以使用 `{{dlcResPath}}` 引用本地资源，`{{pluResPath}}` 仍指向主插件的资源目录。下面是 `resources/card.html`。

```html
<main id="container" style="width:360px;padding:24px;background:#17283d;color:white">
  <h1>{{text}}</h1>
</main>
```

Canvas 模板导出 `render(data, ctx)` 或默认函数。可直接返回图片消息，也可返回图片 Buffer。下面是 `resources/card.canvas.js`。

```js
import { createCanvas } from '@napi-rs/canvas' // 复用主插件的 Canvas 依赖。

export function render ({ text }) {
  const canvas = createCanvas(408, 112) // 画布大小。
  const pen = canvas.getContext('2d') // 获取绘图上下文。
  pen.fillStyle = '#17283d' // 背景颜色。
  pen.fillRect(0, 0, canvas.width, canvas.height) // 填满画布。
  pen.fillStyle = '#ffffff' // 文字颜色。
  pen.font = '28px Bold' // 主插件注册了 MiSans 和 Bold 两种字体。
  pen.fillText(text, 24, 66, 360) // 限制文字宽度。
  return canvas.toBuffer('image/png') // 加载器自动转换为图片消息。
}
```

### 复用内置模板

把下面的对象加入[问候助手](#问候助手示例)的 `commands` 数组，与原指令用逗号分隔。重载后发送 `#问候卡 小叶`，机器人会使用当前问候语生成图片。这个例子无需 Steam API Key 或网络图片。

```js
{
  name: '问候卡', // 发送 #问候卡 小叶。
  args: '昵称', // 不填时使用发送人的昵称。
  desc: '生成一张问候卡', // 帮助页说明。
  cfg: { apiKey: false }, // 只使用本地数据。
  run (e, { args, config, Render }) {
    const nickname = args || e.sender?.nickname || '朋友'
    // 直接返回渲染结果，主插件会回复图片，无需再调用 e.reply。
    return Render.render('inventory/index', {
      data: [{ // 每个对象对应一个分组。
        title: '今日问候', // 分组标题。
        games: [{ // 这个模板用 games 表示卡片列表。
          name: `${config.greeting}，${nickname}！`, // 卡片主标题。
          detail: '祝你今天也玩得开心。', // 第二行文字。
          desc: `来自 ${e.sender?.nickname || '朋友'}`, // 第三行文字。
          noImg: true // 纯文字卡片，跳过封面请求。
        }]
      }]
    })
  }
}
```

`inventory/index` 会按主插件的 `renderType` 设置选择 Puppeteer（1）或 Canvas（2），并沿用自适应列数和最大展示数量。想展示游戏封面，可以去掉 `noImg`，改为填写 `appid: 570` 或 `image` 图片地址。其他模板的参数可从[内置页面列表](../models/pictures/pages.js)查到对应的布局和绘制函数。

### 自定义 HTML 模板

若需要直接指定 `tplFile`，也可把模板和指令放在同一个 DLC 目录下。自定义 HTML 使用 Puppeteer，即使主插件选用了 Canvas，也需要可用的浏览器渲染器。

在 `dlc/greeting/postcard.html` 中写入模板。截图范围由 `#container` 确定。来自消息的文字用 `{{变量名}}` 输出，让模板引擎自动转义。

```html
<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<style>
  body { margin: 0; font-family: "Microsoft YaHei", sans-serif; }
  #container { width: 480px; padding: 32px; color: #f6fbff; background: linear-gradient(120deg, #14283e, #19586a); }
  small { color: #93ebdd; letter-spacing: 3px; }
  h1 { margin: 26px 0 8px; overflow-wrap: anywhere; }
  p { margin: 0; color: #d3e6f0; }
</style>
<main id="container">
  <small>今日问候</small>
  <h1>{{greeting}}，{{nickname}}！</h1>
  <p>祝你今天也玩得开心。</p>
</main>
</html>
```

再创建 `dlc/greeting/postcard.js`，从当前文件定位模板，避免依赖机器人的启动目录。

```js
import { fileURLToPath } from 'node:url' // 把本地文件 URL 转换为当前系统的路径。
import { Render } from '#components' // 在独立模块里直接导入主插件渲染器。

const tplFile = fileURLToPath(new URL('./postcard.html', import.meta.url))

export default {
  name: '明信片', // 发送 #明信片 小叶。
  args: '昵称', // 可选的收件人。
  desc: '用自定义模板生成明信片', // 帮助页说明。
  cfg: { apiKey: false }, // 不请求 Steam。
  run (e, { args, config }) {
    return Render.render('dlc/greeting-postcard', {
      tplFile, // 使用 DLC 目录中的 HTML 文件。
      greeting: config.greeting, // 对应模板中的 {{greeting}}。
      nickname: args || e.sender?.nickname || '朋友' // 对应模板中的 {{nickname}}。
    })
  }
}
```

在 `dlc/greeting/index.js` 顶部添加 `import postcard from './postcard.js'`，再把 `postcard` 放进 `commands` 数组。重载后发送 `#明信片 小叶` 即可查看效果。

## 直接调用主插件函数

DLC 可以直接复用主插件导出的函数，无需模拟发送机器人指令。在 `run(e, ctx)` 中可从 `ctx` 取用常用模块。独立文件可以通过主插件 [package.json](../package.json) 中的导入别名访问同一批模块。

| 模块入口 | 指令内调用 | 用途 |
| --- | --- | --- |
| [#models](../models/index.js) | `ctx.utils.formatDuration(95, 'minutes')` | 格式化为 `1小时35分钟` |
| [#models](../models/index.js) | `await ctx.db.user.getBind(e.user_id)` | 读取发送人当前绑定的 SteamID |
| [#models](../models/index.js) | `await ctx.api.ISteamUser.GetPlayerSummaries(steamId)` | 请求 Steam 玩家资料，返回玩家数组 |
| [#components](../components/index.js) | `ctx.Render.render(path, params)` | 渲染图片。也可导入 `Config`、`Version` 等组件 |
| [#lib](../lib/index.js) | 通过 `import { logger, segment } from '#lib'` 导入 | 使用框架日志和消息段工具 |

`ctx.api.IStoreBrowseService.GetItems` 查询单一类型时仍按数字 ID 取值。同时查询多种商品时，改用带类型的键。例如传入 `[{ appid: 240 }, { bundleid: 240 }]` 后，分别读取 `items['app:240']` 和 `items['bundle:240']`。套餐使用 `sub:编号`。

`ctx.api.IPlayerService.GetGameAchievements(appid)` 仍返回成就数组。需要核对玩家进度版本时，传入第二个参数 `true` 获取包含 `schema_hash`、`groups` 和 `achievements` 的完整响应。

### 在指令中调用

把下面的对象加入 `commands`。发送 `#绑定资料` 时，先查询当前绑定，再通过主插件的 Steam 接口读取昵称，并用工具函数转换好友码。

```js
{
  name: '绑定资料', // 查询发送人当前绑定的账号。
  desc: '查看 Steam 昵称和好友码', // 帮助页说明。
  cfg: { apiKey: true }, // 访问 Steam Web API，使用主插件配置的密钥。
  async run (e, { db, api, utils }) {
    const steamId = await db.user.getBind(e.user_id) // 本地数据库查询。
    if (!steamId) return '请先发送 #steam绑定 好友码'
    const [player] = await api.ISteamUser.GetPlayerSummaries(steamId) // 取数组中的第一位玩家。
    if (!player) return '暂时没有查到玩家资料'
    const code = utils.steam.getFriendCode(steamId) // 在本地转换，保留字符串精度。
    return `${player.personaname} · 好友码 ${code}`
  }
}
```

### 在独立模块中调用

例如在 `dlc/greeting/format.js` 中直接导入 `#models`，调用工具函数时不需要传入 `e` 或 `ctx`。

```js
import { utils } from '#models' // 主插件导出的工具集合。

export function formatPlaytime (minutes) {
  return utils.formatDuration(minutes, 'minutes') || '0分钟' // Steam 游玩时长以分钟计。
}
```

在同目录下用 `import { formatPlaytime } from './format.js'` 导入，调用 `formatPlaytime(95)` 就会得到 `1小时35分钟`。

这些别名适用于主插件的包作用域。若 DLC 目录中另有 `package.json`，请在该包中配置相应的导入路径，或从 DLC 入口使用相对路径，例如 `import { utils } from '../../models/index.js'`。独立任务直接调用函数时不会经过指令的 `cfg` 检查，需要自行处理启用状态和权限。
