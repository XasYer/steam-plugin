import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Version } from '#components'
import { panelPage, panelHeading, panelFooter } from './panels.js'
import { mix, wrapLines } from './sheet.js'

const names = { 'Bug Fixes': '修复', 'Performance Improvements': '优化', Features: '新增' }

// 内置变更记录采用 conventional-changelog 格式，保留最近三期可读内容。
async function releases () {
  const md = await readFile(join(Version.pluginPath, 'CHANGELOG.md'), 'utf8').catch(() => '')
  const versions = []
  let type
  for (const line of md.split(/\r?\n/)) {
    const header = /^## \[([^\]]+)\].*\((\d{4}-\d\d-\d\d)\)/.exec(line)
    if (header) {
      if (versions.length === 3) break
      type = '更新'
      versions.push({ version: header[1], date: header[2], logs: [] })
    } else if (line.startsWith('### ')) type = names[line.slice(4)] || '更新'
    else if (versions.length && line.startsWith('* ')) {
      const title = line.slice(2).replace(/\s+\(\[[a-f0-9]+\]\([^)]+\)\)$/, '')
      const logs = versions.at(-1).logs
      if (!logs.some(log => log.title === title)) logs.push({ title, type })
    }
  }
  return versions
}

export async function versionSheet ({ currentVersion, changelogs }, hour) {
  const current = currentVersion || Version.pluginVersion
  const records = changelogs || await releases()
  const { p, t } = panelPage('version-info', '版本记录', 1024, hour)
  p.text('steam-plugin  v' + current, 36, 129, 478, 24, t.sub, true)
  let y = 183
  for (const record of records) {
    const version = String(record.version).replace(/^v/, '')
    const active = version === String(current).replace(/^v/, '')
    y = panelHeading(p, t, y, active ? 'star' : 'clock', t.keys[active ? 0 : 1],
      'v' + version + (active ? '　当前版本' : ''), record.date || '')
    const logs = record.logs || []
    for (const entry of logs) {
      const lines = [entry.title || entry, ...(entry.logs || [])].flatMap(s =>
        wrapLines(String(s).replace(/<[^>]*>/g, ''), 810, 21, 6))
      const h = 35 + Math.max(1, lines.length) * 31
      const type = entry.type || '更新'
      const color = t.keys[{ 修复: 2, 优化: 1, 新增: 0 }[type] ?? 3]
      p.rect(32, y, 960, h, t.panel, 15)
      p.rect(50, y + 16, 76, 34, mix(t.panel, color, 0.14), 10)
      p.text(type, 50, y + 33, 76, 17, color, true, 'center')
      lines.forEach((line, j) => p.text(line, 145, y + 33 + j * 31, 818, 21, t.ink, false, 'left', 16))
      y += h + 9
    }
  }
  if (!records.length) {
    p.text('暂无更新记录', 36, y + 43, 480, 24, t.sub)
    y += 86
  }
  return panelFooter(p, t, y, '共 ' + records.length + ' 个版本')
}
