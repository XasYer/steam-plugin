import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import MarkdownIt from 'markdown-it'
import { parse } from 'yaml'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import bash from 'highlight.js/lib/languages/bash'
import json from 'highlight.js/lib/languages/json'
import yaml from 'highlight.js/lib/languages/yaml'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import { commands, gallery } from '../src/catalog.js'

for (const [name, syntax] of Object.entries({ javascript, bash, json, yaml, xml, css }))
  hljs.registerLanguage(name, syntax)
export const root = fileURLToPath(new URL('../', import.meta.url))
export const repo = 'https://github.com/XasYer/steam-plugin'
const mount = (process.env.HANDBOOK_BASE ?? 'steam-plugin').split('/').filter(Boolean).join('/')
export const base = mount ? '/' + mount + '/' : '/'
const read = (path) => readFileSync(resolve(root, path), 'utf8').replace(/\r\n/g, '\n')
export const reference = parse(read('content/reference.yaml'))
const { version, groups, tips } = reference
const guide = [
  ['开始使用', 'guide/start', '快速开始', '从安装主插件到收到第一张 Steam 图片。'],
  ['开始使用', 'guide/setup', 'Key 与网络', '设置 Steam Web API Key、地区、代理与超时。'],
  ['开始使用', 'guide/binding', '绑定与切换账号', '用好友码关联账号，了解多账号切换与解绑的影响。'],
  ['开始使用', 'guide/admin', '网页管理后台', '安装 steam-admin，安全地打开本机控制台。'],
  ['开始使用', 'guide/auth', '扫码登录与授权', '按需启用 steam-auth，了解会话权限与退出方式。'],
  ['功能指南', 'guide/library', '玩家与游戏库', '查询名片、库存、最近游玩、愿望单和成就。'],
  ['功能指南', 'guide/store', '商店与排行榜', '从游戏名找到 AppID，查详情、折扣和各期榜单。'],
  ['功能指南', 'guide/group', '群友与统计', '查看谁在玩什么，理解群内统计的来源。'],
  ['功能指南', 'guide/push', '订阅与推送', '管理开关、轮询、防抖、退群清理与降价提醒。'],
  ['功能指南', 'guide/render', '图片与动图', '选择渲染引擎，调整显示上限和状态动图。'],
  ['维护与参考', 'reference/settings', '配置项一览', '按配置文件查找字段、默认值、可选范围和设置指令。'],
  ['维护与参考', 'guide/maintenance', '更新、备份与恢复', '维护主插件、数据库与本地扩展。'],
  ['维护与参考', 'guide/faq', '常见问题', '从症状定位安装、查询、图片、推送和扩展问题。'],
  ['维护与参考', 'reference/changelog', '更新记录', '从仓库的 CHANGELOG 摘录最近版本。']
]
const sections = [
  ['install', '安装与管理', '## 安装和移除', '获取、更新、启停扩展，管理生产依赖与服务。'],
  ['quickstart', '编写第一个 DLC', '## 问候助手示例', '从最小的问候指令开始，让帮助和配置自动生成。'],
  ['commands', '指令与权限', '## 扩展声明', '声明指令、参数、别名和权限，也可以使用原生 App。'],
  ['lifecycle', '任务与生命周期', '### 定时任务和事件', '管理定时任务、机器人事件和扩展生命周期。'],
  ['settings', '配置与上下文', '### 设置类型', '声明设置类型、敏感字段，按需读取运行时配置。'],
  ['services', '服务与指令拦截', '## 服务与指令拦截', '发布服务、增强方法、拦截指令和验证绑定。'],
  ['storage', '数据库与缓存', '## 数据库和缓存', '使用 node:sqlite、事务和扩展独立的缓存空间。'],
  ['theme', '图片主题', '## 界面主题', '按页面替换内置图片，或为其他 DLC 提供主题。'],
  ['render', '渲染图片', '## 渲染图片', '使用本地模板、内置布局或自定义 HTML 绘制图片。'],
  ['functions', '调用主插件函数', '## 直接调用主插件函数', '在指令与独立模块中复用主插件的现有能力。']
]
const slugify = (text) =>
  text
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
const code = (text) => '`' + text + '`'

function configReference() {
  const out = [
    '实际配置在 ' +
      code('config/config/') +
      ' 中。下表根据主插件的公开默认值和设置说明生成。修改用户配置即可，更新时默认模板可能被替换。',
    '> 主人发送 ' +
      code('#steam设置') +
      ' 查看当前值。布尔值用「开启」或「关闭」，数字直接写在设置名后。密钥和含密码的代理地址请在本机填写。'
  ]
  for (const [file, group] of Object.entries(groups)) {
    out.push('## ' + group.title + ' · ' + file + '.yaml')
    const rows = ['| 配置字段 | 默认值 | 含义与设置方式 |', '| --- | --- | --- |']
    for (const [key, field] of Object.entries(group.fields)) {
      const { value } = field
      const example =
        field.type === 'boolean'
          ? value
            ? '关闭'
            : '开启'
          : field.type === 'array' || /proxy/i.test(key)
            ? ''
            : ' ' + value
      const limits =
        field.options?.map((o) => o.value + ' ' + o.label).join(' / ') ||
        (field.min !== undefined
          ? '最小 ' + field.min + (field.max !== undefined ? '，最大 ' + field.max : '')
          : '')
      const extra = [
        field.desc,
        limits,
        example ? code('#steam设置' + field.key + example) : '通过 YAML 或后台设置'
      ]
        .filter(Boolean)
        .join(' · ')
      rows.push(
        '| ' +
          code(key) +
          ' | ' +
          code(JSON.stringify(value)) +
          ' | **' +
          field.title +
          '** · ' +
          extra.replaceAll('|', '\\|') +
          ' |'
      )
    }
    out.push(rows.join('\n'))
  }
  out.push(
    '## 提示语 · tips.yaml',
    '保留消息中 ' + code('{{type}}') + '、' + code('{{steamId}}') + ' 等占位符。修改提示语不会改变指令权限。',
    [
      '| 字段 | 默认消息 |',
      '| --- | --- |',
      ...Object.entries(tips).map(
        ([key, value]) =>
          '| ' + code(key) + ' | ' + String(value).replaceAll('|', '\\|').replaceAll('\n', ' ') + ' |'
      )
    ].join('\n'),
    '## 扩展设置',
    '每个扩展分别写入 ' +
      code('dlc_<目录名>.yaml') +
      '。字段和默认值由扩展的 ' +
      code('settings') +
      ' 声明，见[设置类型](/dlc/settings/)。'
  )
  return out.join('\n\n')
}

function articles() {
  const pages = guide.map(([group, path, title, description]) => {
    let body
    if (path === 'reference/settings') body = configReference()
    else if (path === 'reference/changelog') {
      body = read('content/changelog.md')
      body += '\n[查看完整更新记录](' + repo + '/blob/main/CHANGELOG.md)'
    } else body = read('content/' + path.split('/')[1] + '.md')
    return { group, path, title, description, body }
  })
  // DLC 手册按标题拆页，章节消失时让构建失败，避免漏页。
  const source = read('content/dlc.md')
  const starts = sections.map(([, , marker]) => source.indexOf('\n' + marker + '\n'))
  for (const [i, [name, title, marker, description]] of sections.entries()) {
    if (starts[i] < 0 || starts[i] <= starts[i - 1]) throw new Error('请检查 DLC 手册章节 ' + marker)
    let body = source.slice(starts[i] + 1, starts[i + 1]).trim()
    if (!i) body = source.slice(source.indexOf('\n'), starts[i]).trim() + '\n\n' + body
    pages.push({ group: 'DLC 开发', path: 'dlc/' + name, title, description, body })
  }
  return pages
}

export function handbook() {
  const docs = articles()
  const anchors = new Map()
  const md = new MarkdownIt({
    html: false,
    linkify: false,
    highlight(str, lang) {
      if (lang && hljs.getLanguage(lang)) return hljs.highlight(str, { language: lang }).value
      return ''
    }
  })
  const fence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, idx, opts, env, renderer) => {
    const lang = md.utils.escapeHtml(tokens[idx].info.trim().split(/\s+/)[0] || 'text')
    return (
      '<div class="code-box"><div class="code-label"><span>' +
      lang +
      '</span><button class="copy-code" type="button">复制</button></div>' +
      fence(tokens, idx, opts, env, renderer) +
      '</div>'
    )
  }
  md.renderer.rules.table_open = () => '<div class="doc-table"><table>'
  md.renderer.rules.table_close = () => '</table></div>'
  for (const doc of docs) {
    doc.tokens = md.parse(doc.body, {})
    doc.headings = []
    const used = new Set()
    for (const [i, t] of doc.tokens.entries()) {
      if (t.type !== 'heading_open') continue
      const title = doc.tokens[i + 1].content.replaceAll('`', '')
      const stem = slugify(title)
      let id = stem,
        n = 1
      while (used.has(id)) id = stem + '-' + n++
      used.add(id)
      if (doc.group === 'DLC 开发') anchors.set(id, doc.path)
      t.attrSet('id', id)
      t.attrSet('tabindex', '-1')
      doc.headings.push({ title, id, level: Number(t.tag.slice(1)) })
    }
  }
  const index = []
  for (const doc of docs) {
    for (const t of doc.tokens)
      for (const child of t.children || []) {
        if (child.type === 'image') {
          const src = child.attrGet('src')
          if (!src.startsWith('/examples/')) throw new Error('请使用本地公开示例图片')
          child.attrSet('src', base + src.slice(1))
          child.attrSet('loading', 'lazy')
        }
        if (child.type !== 'link_open') continue
        let href = child.attrGet('href')
        if (href.startsWith('#') && doc.group === 'DLC 开发') {
          const anchor = decodeURIComponent(href.slice(1))
          if (!anchors.has(anchor)) throw new Error('找不到章节 ' + anchor)
          href = '/' + anchors.get(anchor) + '/' + href
        }
        if (href.startsWith('/')) href = base + href.slice(1)
        if (/^https?:/.test(href)) {
          child.attrSet('rel', 'noopener noreferrer')
          child.attrSet('target', '_blank')
        }
        child.attrSet('href', href)
      }
    doc.html = md.renderer.render(doc.tokens, md.options, {})
    let section
    for (const t of doc.tokens) {
      if (!section || t.type === 'heading_open') {
        const id = t.attrGet('id') || ''
        section = {
          label: doc.headings.find((h) => h.id === id)?.title || doc.title,
          title: doc.title,
          group: doc.group,
          url: doc.path + '/' + (id ? '#' + id : ''),
          text: ''
        }
        index.push(section)
      }
      if (t.type === 'inline') section.text += ' ' + t.content.replaceAll('`', '')
    }
    delete doc.tokens
    delete doc.body
  }
  const pages = [
    {
      path: '',
      title: 'Steam Plugin',
      description:
        '适用于 Miao-Yunzai 与 TRSS-Yunzai 的 Steam 插件文档。安装、指令、推送、网页管理和 DLC 开发指南。'
    },
    {
      path: 'commands',
      title: '指令速查',
      description: '按功能和权限查找常用指令。复制后，记得把示例中的编号替换成自己的。'
    },
    {
      path: 'gallery',
      title: '功能图鉴',
      description: '用模拟数据展示插件出图效果。点击卡片查看原图，也可以直接复制对应指令。'
    },
    ...docs,
    { path: '404', title: '找不到这一页', description: '页面可能已移动，试试搜索功能或返回首页。' }
  ]
  const menu = docs.map(({ path, group, title }) => ({ path, group, title }))
  const renderData = (page) => ({
    page,
    menu,
    base,
    version,
    repo,
    commands: page.path === 'commands' ? commands : [],
    commandCount: commands.length,
    gallery: page.path === 'gallery' ? gallery : page.path === '' ? gallery.slice(0, 3) : []
  })
  for (const c of commands)
    index.push({
      label: c.text,
      title: c.category,
      group: '指令',
      url: 'commands/?q=' + encodeURIComponent(c.text),
      text: c.desc + ' ' + c.dlc
    })
  return { pages, index, renderData }
}
