import { panelPage, panelHeading, panelFooter } from './panels.js'
import { mix, wrapLines } from './sheet.js'

const icons = { steam: 'link', other: 'monitor', gif: 'play', push: 'pulse', setAll: 'check' }

function command (item, dlc) {
  if (item.sensitive) return '请在本地 YAML 或锅巴面板中设置'
  if (!dlc && item.type === 'array') return '#steam添加/删除' + item.key + ' 内容'
  const suffix = { boolean: '开启/关闭', array: ' JSON', object: ' JSON', string: ' 内容' }
  return '#steam设置' + item.key + (suffix[item.type] ?? ' ' + item.def)
}

function status (item, value, file) {
  if (item.sensitive || (file === 'steam' && item.type === 'string')) return value ? '已设置' : '未设置'
  if (item.type === 'boolean') return value ? '已开启' : '已关闭'
  if (item.type === 'array') return (Array.isArray(value) ? value.length : 0) + ' 项'
  if (item.type === 'object') return '已配置对象'
  if (value == null || value === '') return '未设置'
  const label = item.options?.find(option => option.value === value)?.label
  return label ? value + ' · ' + label : String(value)
}

export function settingsSheet ({ schema, groups, selected }, hour) {
  const entries = Object.entries(schema).filter(([, g]) => Object.keys(g.cfg).length)
  const n = entries.reduce((n, [, g]) => n + Object.keys(g.cfg).length, 0)
  const { p, t } = panelPage('settings', 'Steam 设置', 1280, hour)
  p.text(n + ' 项配置　·　仅机器人主人可用', 37, 130, 540, 22, t.sub, true)
  let y = 178
  for (const [file, group] of entries) {
    const list = Object.entries(group.cfg)
    const color = t.keys[group.dlc ? 3 : 1]
    y = panelHeading(p, t, y, icons[file] || 'box', color, group.title, list.length + ' 项')
    for (let i = 0; i < list.length; i += 2) {
      const row = list.slice(i, i + 2)
      const w = row.length === 1 ? 1216 : 600
      const desc = row.map(([, item]) => item.showDesc === false ? [] : wrapLines(item.desc || '', w - 44, 17, 4))
      const h = 100 + 24 * Math.max(...desc.map(lines => lines.length))
      row.forEach(([field, item], j) => {
        const value = groups[file]?.[field] ?? item.def
        const label = status(item, value, file)
        const active = item.key === selected
        const tone = label === '已开启' ? t.keys[0] : ['已关闭', '未设置', '0 项'].includes(label) ? t.muted : color
        const x = 32 + j * 616
        if (active) p.rect(x - 2, y - 2, w + 4, h + 4, color, 18)
        p.rect(x, y, w, h, t.panel, 16)
        const badge = Math.min(248, Math.max(96, label.length * 18 + 32))
        p.text(item.title || item.key, x + 21, y + 33, w - badge - 59, 22, t.ink, true, 'left', 16)
        p.rect(x + w - badge - 19, y + 15, badge, 36, mix(t.panel, tone, 0.13), 10)
        p.text(label, x + w - badge - 11, y + 33, badge - 16, 18, tone, true, 'center', 13)
        p.text(command(item, group.dlc), x + 21, y + 72, w - 42, 18, color, true, 'left', 14)
        desc[j].forEach((line, k) => p.text(line, x + 21, y + 103 + k * 24, w - 42, 17, t.sub, false, 'left', 14))
      })
      y += h + 14
    }
  }
  return panelFooter(p, t, y, 'API Key、代理地址和敏感项仅显示配置状态')
}
