import { gamePage, gameFooter, mint, ink, muted } from './covers.js'
import { paper, frame, tabs } from './manual.js'

const colors = [mint, paper.keys[1]]
const number = new Intl.NumberFormat('en-US')

export function apiSheet ({ dates, time, totals, count, max, rows }) {
  const p = gamePage('api-stats', 'API 调用统计', `共 ${count} 个接口　·　今日截至 ${time}　·　按今日调用次数排序`, 1000)
  dates.forEach((date, i) => {
    const x = 32 + i * 476
    frame(p, paper, x, 150, 460, 122, tabs[i])
    p.rect(x + 26, 178, 12, 12, colors[i], 6)
    p.text(i ? '昨天' : '今天', x + 50, 184, 80, 20, ink, true)
    p.text(date, x + 164, 184, 270, 17, muted, false, 'right')
    p.text(number.format(totals[i]) + ' 次', x + 25, 230, 412, 36, colors[i], true)
  })
  p.text('接口名称', 55, 315, 340, 20, ink, true)
  p.text('调用量对比', 451, 315, 220, 20, ink, true)
  p.text('次数', 738, 315, 94, 20, ink, true, 'right')
  p.text('当日占比', 843, 315, 104, 20, ink, true, 'right')
  let y = 350
  frame(p, paper, 32, y, 936, rows.length * 99)
  rows.forEach(({ name, values }, i) => {
    if (i) p.rect(53, y, 894, 1, paper.line)
    const match = /^(.+)\/([^/]+)\/(v\d+)$/i.exec(name)
    p.text(match ? match[2] : name, 54, y + (match ? 34 : 49), 376, 22, ink, true, 'left', 14)
    if (match) p.text(match[1] + ' / ' + match[3], 54, y + 66, 376, 16, muted)
    values.forEach((n, j) => {
      const cy = y + 33 + j * 33
      p.rect(452, cy - 6, 256, 12, paper.off, 6)
      if (n) p.rect(452, cy - 6, Math.max(4, n * 256 / max), 12, colors[j], 6)
      p.text(number.format(n), 715, cy, 117, 19, colors[j], true, 'right', 12)
      p.text(totals[j] ? (100 * n / totals[j]).toFixed(1) + '%' : '—', 843, cy, 104, 17, muted, false, 'right')
    })
    y += 99
  })
  return gameFooter(p, y, (count > rows.length ? '已隐藏 ' + (count - rows.length) + ' 个接口　·　' : '') + '上方为今天，下方为昨天')
}
