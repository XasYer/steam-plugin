import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Version } from '#components'
import { page, masthead, chapter, footer } from './manual.js'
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
  const { p, t } = page('version-info', 1024, hour)
  masthead(p, '版本记录', 'steam-plugin  v' + current)
  let y = 184
  for (const [i, record] of records.entries()) {
    const version = String(record.version).replace(/^v/, '')
    const active = version === String(current).replace(/^v/, '')
    const rows = (record.logs || []).map(entry => {
      const lines = [entry.title || entry, ...(entry.logs || [])].flatMap(s =>
        wrapLines(String(s).replace(/<[^>]*>/g, ''), 810, 21, 6))
      return { type: entry.type || '更新', lines, h: 31 + Math.max(1, lines.length) * 31 }
    })
    const h = rows.reduce((sum, row) => sum + row.h, 74)
    chapter(p, t, {
      x: 32, y, w: 960, h, icon: active ? 'star' : 'clock', number: i + 1,
      title: 'v' + version + (active ? '　当前版本' : ''), detail: record.date
    })
    let top = y + 66
    for (const { type, lines, h } of rows) {
      const color = t.keys[{ 修复: 2, 优化: 1, 新增: 0 }[type] ?? 3]
      if (top > y + 66) p.rect(52, top, 920, 1.5, t.line)
      p.rect(52, top + 14, 76, 34, mix(t.panel, color, 0.15), 9)
      p.text(type, 52, top + 31, 76, 18, color, true, 'center', 14)
      lines.forEach((line, j) => p.text(line, 147, top + 31 + j * 31, 821, 21, t.ink, false, 'left', 16))
      top += h
    }
    y += h + 20
  }
  if (!records.length) {
    p.text('暂无更新记录', 36, y + 43, 480, 24, t.sub)
    y += 86
  }
  return footer(p, t, y + 24, '更新日志　·　共 ' + records.length + ' 个版本')
}
