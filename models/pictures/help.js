import { panelPage, panelHeading, panelFooter } from './panels.js'
import { wrapLines } from './sheet.js'
import { gridRows } from '../gridColumns.js'

export function helpSheet (groups, hour) {
  const count = groups.reduce((n, group) => n + group.list.length, 0)
  const columns = count > 54 ? 4 : 3
  const width = columns * 358 + 52
  const { p, t } = panelPage('help', 'Steam 帮助', width, hour)
  p.text(groups.length + ' 个分类　·　' + count + ' 条可用指令', 37, 130, width - 462, 23, t.sub, true)
  let y = 178
  for (const [index, group] of groups.entries()) {
    const color = t.keys[index % t.keys.length]
    const hint = [group.note, group.list.length + ' 条'].filter(Boolean).join('　·　')
    y = panelHeading(p, t, y, group.icon || 'box', color, group.group, hint)
    for (const row of gridRows(group.list, columns)) {
      // 末行不足时均分整行，DLC 的说明文本可以换行，不修改原始帮助注册表。
      const step = (width - 52) / row.length
      const w = step - 52
      const descriptions = row.map(item => wrapLines(item.desc || '', w, 17, 3))
      const h = 61 + 24 * Math.max(...descriptions.map(lines => lines.length))
      row.forEach(({ title }, i) => {
        const x = 32 + step * i
        p.rect(x, y, step - 12, h, t.panel, 16)
        p.text(title, x + 20, y + 28, w, 21, color, true, 'left', 15)
        descriptions[i].forEach((line, j) => p.text(line, x + 20, y + 60 + j * 24, w, 17, t.sub, false, 'left', 14))
      })
      y += h + 11
    }
  }
  return panelFooter(p, t, y, '仅显示当前账号和权限可用的指令')
}
