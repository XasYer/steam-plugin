import { build } from 'vite'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { resolve, dirname, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { root, base, handbook } from './content.mjs'
import { document } from './render.mjs'

const dist = resolve(root, 'dist')
function emit(path, contents) {
  const target = resolve(dist, path)
  if (relative(dist, target).startsWith('..')) throw new Error('页面路径越界')
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, contents)
}
const { pages, index, renderData } = handbook()
await build()
await build({
  build: {
    ssr: 'src/entry-server.js',
    outDir: '.ssr',
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: 'render.mjs' } }
  }
})
const { render } = await import(pathToFileURL(resolve(root, '.ssr/render.mjs')))
const template = readFileSync(resolve(dist, 'index.html'), 'utf8')
const outputs = new Map()
for (const page of pages) {
  const route = page.path && page.path !== '404' ? page.path + '/' : page.path === '404' ? '404.html' : ''
  const html = await document(template, render, renderData(page))
  if (!html.includes('id="initial"') || html.includes('<!--content-->') || html.includes('<!--head-->'))
    throw new Error('模板注入失败')
  emit(page.path === '404' ? route : route + 'index.html', html)
  outputs.set(base + route, html)
}
emit('search.json', JSON.stringify(index))
emit('.nojekyll', '')
const origin = process.env.PAGES_ORIGIN || 'https://xasyer.github.io'
const urls = [...outputs.keys()]
  .filter((path) => !path.endsWith('404.html'))
  .map((path) => '<url><loc>' + new URL(path, origin).href + '</loc></url>')
emit(
  'sitemap.xml',
  '<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.join('\n') +
    '</urlset>'
)

// GitHub Pages 不接管 SPA 路由。发布之前逐页校验子目录、锚点与本地资源。
let links = 0
for (const [path, html] of outputs) {
  for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(?:https?:|mailto:|data:)/.test(href)) continue
    const url = new URL(href, origin + path)
    const target = outputs.get(url.pathname)
    if (
      !url.pathname.startsWith(base) ||
      (!target && !existsSync(resolve(dist, url.pathname.slice(base.length))))
    ) {
      throw new Error('无效链接 ' + path + ' → ' + href)
    }
    if (target && url.hash && !target.includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"')) {
      throw new Error('无效锚点 ' + path + ' → ' + href)
    }
    links++
  }
}
console.log('已预渲染 ' + outputs.size + ' 个页面，检查 ' + links + ' 个站内链接和资源。')
