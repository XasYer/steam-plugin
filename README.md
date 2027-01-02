# Steam Plugin 使用手册

[在线手册](https://xasyer.github.io/steam-plugin/) · [指令速查](https://xasyer.github.io/steam-plugin/commands/) · [图片预览](./docs/previews/) · [主插件](https://github.com/XasYer/steam-plugin/tree/main)

`docs` 分支独立维护使用手册、DLC 开发指南和主仓库 README 的预览图。安装插件请使用 [main 分支](https://github.com/XasYer/steam-plugin/tree/main#readme)。两条分支各自维护历史。

## 本地预览

使用 Node.js 24，在仓库根目录运行以下命令。

```bash
cd docs
npm ci --workspaces=false
npm run dev
```

开发地址为 [localhost:5173/steam-plugin/](http://127.0.0.1:5173/steam-plugin/)。修改编译脚本或配置参考后，重启开发服务器。站内搜索使用本地索引，可按 Ctrl K 或 ⌘ K 打开。

```bash
npm test
npm run build
npm run preview
```

生产预览地址为 [localhost:4173/steam-plugin/](http://127.0.0.1:4173/steam-plugin/)。构建时会为每一篇指南生成独立 HTML，并验证站内链接、锚点和资源。

## 更新手册

| 位置 | 用途 |
| --- | --- |
| [docs/content/](./docs/content/) | 使用指南、安装步骤、维护与排错 |
| [docs/src/catalog.js](./docs/src/catalog.js) | 指令示例、权限和图鉴说明 |
| [docs/previews/](./docs/previews/) | 主插件 README 直接引用的原图。更改文件名时同步更新主分支中的链接 |
| [docs/public/examples/](./docs/public/examples/) | 文档站图鉴与缩略图，随站点发布 |
| [docs/scripts/](./docs/scripts/) | 公开资料同步、搜索索引、校验和静态构建 |
| [docs/src/](./docs/src/) | Vue 组件和样式，与 [steam-admin 前端](https://github.com/XasYer/steam-admin/tree/dev/src)共用设计规范 |

手册自带参考资料，预览和发布无需安装主插件。需要同步新版本时，在 `docs/` 下指定一份可信、干净的主插件源码。将示例路径替换为本机的主插件目录。

```bash
npm run sync -- ../../steam-plugin
npm test
npm run build
```

同步脚本读取指定目录中的公开默认模板、设置定义、版本、更新记录和 DLC 手册，更新 `content/reference.yaml`、`content/changelog.md` 和 `content/dlc.md`。提交前检查这三个文件和指令示例。预览图请使用模拟数据，避免上传用户配置、聊天记录、数据库和登录凭据。

## 发布

推送到 `docs` 分支会触发 [GitHub Pages 工作流](./.github/workflows/pages.yml)。在仓库的 Settings → Pages 中选择 GitHub Actions 作为发布源，并允许 `docs` 部署到 `github-pages` 环境。

Pages 只发布 `docs/dist/`。工作流按仓库名设置站点路径。部署在域名根路径时，将 `HANDBOOK_BASE` 设为 `/`，并将 `PAGES_ORIGIN` 设为实际站点的 HTTPS 来源。发布后可检查[快速开始](https://xasyer.github.io/steam-plugin/guide/start/)和 [DLC 指令与权限](https://xasyer.github.io/steam-plugin/dlc/commands/)。
