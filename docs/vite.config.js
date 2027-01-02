import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { root, base, handbook } from './scripts/content.mjs'
import { document } from './scripts/render.mjs'

export default defineConfig({
  base,
  appType: 'mpa',
  plugins: [
    vue(),
    {
      name: 'handbook-preview',
      apply: 'serve',
      configureServer(server) {
        let site
        server.watcher.on('change', (file) => {
          if (/\.(md|yaml|mjs|js)$/.test(file)) {
            site = undefined
            server.ws.send({ type: 'full-reload' })
          }
        })
        server.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url, 'http://localhost')
          if (!url.pathname.startsWith(base)) return next()
          const route = url.pathname
            .slice(base.length)
            .replace(/index\.html$/, '')
            .replace(/\/$/, '')
          if (route !== 'search.json' && !req.headers.accept?.includes('text/html')) return next()
          try {
            site ??= handbook()
            if (route === 'search.json') {
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              return res.end(JSON.stringify(site.index))
            }
            const page = site.pages.find((p) => p.path === route) || site.pages.at(-1)
            const template = await server.transformIndexHtml(
              url.pathname,
              readFileSync(resolve(root, 'index.html'), 'utf8')
            )
            const { render } = await server.ssrLoadModule('/src/entry-server.js')
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(await document(template, render, site.renderData(page)))
          } catch (error) {
            server.ssrFixStacktrace(error)
            next(error)
          }
        })
      }
    }
  ],
  build: { target: 'es2022', license: { fileName: 'assets/licenses.txt' } }
})
