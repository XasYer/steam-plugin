import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { root, base, handbook, reference } from './content.mjs'
import { commands, gallery } from '../src/catalog.js'

const { pages, index } = handbook()
const seen = new Set()
for (const page of pages) {
  assert(!seen.has(page.path), '重复的页面 ' + page.path)
  seen.add(page.path)
  assert(page.title && page.description, '缺少页面标题或描述')
  if (page.group) {
    assert(page.html && page.headings.length, '缺少章节 ' + page.path)
    assert(!page.html.includes('<script'), '手册正文含未转义脚本')
  }
}
const examples = new Set()
for (const c of commands) {
  assert(c.text.startsWith('#steam') && c.desc && seen.has(c.path), '无效的指令示例 ' + c.text)
  assert(!examples.has(c.text), '重复指令 ' + c.text)
  examples.add(c.text)
}
for (const shot of gallery) {
  assert(examples.has(shot.text), '图鉴缺少对应指令 ' + shot.text)
  for (const ext of ['.jpg', '-thumb.jpg'])
    assert(existsSync(resolve(root, 'public/examples/' + shot.id + ext)), '图片缺失 ' + shot.id)
}
const settings = pages.find((p) => p.path === 'reference/settings').html
assert.match(reference.version, /^\d+\.\d+\.\d+/, '缺少主插件版本')
assert(Object.keys(reference.groups).length && Object.keys(reference.tips).length, '缺少配置或提示语')
for (const [file, group] of Object.entries(reference.groups)) {
  assert(group.title && Object.keys(group.fields).length, '配置分组为空 ' + file)
  for (const [key, field] of Object.entries(group.fields)) {
    assert(field.title && field.key && field.type, '设置说明不完整 ' + file + '.' + key)
    assert(Object.hasOwn(field, 'value'), '缺少默认值 ' + file + '.' + key)
    assert(settings.includes('<code>' + key + '</code>'), '参考文档缺少配置项 ' + key)
  }
}
for (const key of Object.keys(reference.tips))
  assert(settings.includes('<code>' + key + '</code>'), '参考文档缺少提示语 ' + key)
for (const item of index) {
  const url = new URL(base + item.url, 'https://example.org')
  const path = url.pathname.slice(base.length).replace(/\/$/, '')
  assert(seen.has(path), '索引缺少页面 ' + path)
  if (url.hash)
    assert(
      pages
        .find((p) => p.path === path)
        ?.headings.some((h) => h.id === decodeURIComponent(url.hash.slice(1))),
      '索引锚点无效'
    )
}
console.log(
  `已校验 ${pages.length} 个页面、${examples.size} 条指令、${index.length} 条搜索记录、${gallery.length} 组图片与配置字段`
)
