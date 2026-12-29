import { page, masthead, chapter, footer } from './manual.js'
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
  const { p, t } = page('settings', 1280, hour)
  masthead(p, 'Steam 设置', n + ' 项配置　·　仅机器人主人可用')
  let y = 184
  for (const [index, [file, group]] of entries.entries()) {
    const list = Object.entries(group.cfg)
    const rows = []
    // 两列共享行高，长说明只增高当前一行，奇数末项利用整行宽度。
    for (let i = 0; i < list.length; i += 2) {
      const items = list.slice(i, i + 2)
      const w = 1212 / items.length
      const desc = items.map(([, item]) => item.showDesc === false ? [] : wrapLines(item.desc || '', w - 48, 17, 4))
      rows.push({ items, w, desc, h: 85 + 24 * Math.max(...desc.map(lines => lines.length)) })
    }
    const h = rows.reduce((h, row) => h + row.h, 70)
    chapter(p, t, {
      x: 32, y, w: 1216, h, number: index + 1, title: group.title,
      icon: icons[file] || 'box', detail: list.length + ' 项'
    })
    let top = y + 64
    for (const { items, w, desc, h } of rows) {
      if (top > y + 64) p.rect(52, top, 1176, 1.5, t.line)
      items.forEach(([field, item], j) => {
        const label = status(item, groups[file]?.[field] ?? item.def, file)
        const tone = label === '已开启' ? t.keys[0] : ['已关闭', '未设置', '0 项'].includes(label) ? t.sub : t.keys[1]
        const x = 34 + j * w
        if (j) p.rect(x, top + 12, 1.5, h - 24, t.line)
        if (item.key === selected) {
          p.rect(x + 7, top + 5, w - 14, h - 10, t.tint, 10)
          p.rect(x + 7, top + 12, 5, h - 24, t.keys[2], 3)
        }
        const badge = Math.min(248, Math.max(96, label.length * 18 + 32))
        p.text(item.title || item.key, x + 22, top + 30, w - badge - 58, 22, t.ink, true, 'left', 16)
        p.rect(x + w - badge - 20, top + 13, badge, 34, mix(t.panel, tone, 0.14), 9)
        p.text(label, x + w - badge - 12, top + 30, badge - 16, 18, tone, true, 'center', 13)
        p.text(command(item, group.dlc), x + 22, top + 61, w - 44, 18, t.keys[group.dlc ? 4 : 1], true, 'left', 14)
        desc[j].forEach((line, k) => p.text(line, x + 22, top + 88 + k * 24, w - 44, 17, t.sub, false, 'left', 14))
      })
      top += h
    }
    y += h + 20
  }
  return footer(p, t, y + 24, 'API Key、代理地址和敏感项仅显示配置状态')
}
