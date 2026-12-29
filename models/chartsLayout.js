import { gridColumns, gridRows } from './gridColumns.js'
import { wrap } from './storeLayout.js'
import { paper, tabs } from './pictures/manual.js'

const width = 936
const pad = 34
const inner = width - pad * 2
const gap = 11
const [mint, , gold, rose] = paper.keys
const quiet = paper.sub
const tierColors = { 铂金级: tabs[5], 黄金级: tabs[4], 白银级: tabs[1], 青铜级: tabs[3] }
// 年份两侧共用同一枝月桂，右侧由渲染器镜像。
const laurel = 'M35 85Q-6 60 16 13Q-2 59 35 82Z M16 16Q14 7 25 1Q24 10 16 16Z' +
  'M12 27Q4 20 8 10Q14 18 12 27M12 27Q14 16 24 16Q21 25 12 27Z' +
  'M9 41Q0 36 1 24Q9 31 9 41M9 41Q10 30 20 27Q18 37 9 41Z' +
  'M11 55Q1 53 0 41Q9 44 11 55M11 55Q9 45 18 39Q19 49 11 55Z' +
  'M18 68Q6 68 3 57Q13 59 18 68M18 68Q13 59 20 52Q24 62 18 68Z' +
  'M28 78Q16 82 11 72Q20 71 28 78M28 78Q20 70 25 64Q31 70 28 78Z'
const legends = {
  live: ['在线人数与峰值对比', '在线 / 峰值 / 现价'],
  daily: ['当日峰值 · 较上周变化', '峰值 / 变动 / 现价'],
  week: ['较上周变化 · 连续上榜周数', '升降 / 连榜周数 / 现价'],
  sales: ['较上周变化 · 截至上周的连榜周数', '升降 / 上周连榜周数 / 现价']
}
const format = new Intl.NumberFormat('en-US')
const number = n => Number.isFinite(n) ? format.format(n) : '—'

function stats (game, kind) {
  const { online, peak, weeks, change, review, score } = game
  if (kind === 'year') return {}
  if (kind === 'month') {
    const color = !score ? quiet : score >= 6 ? mint : score === 5 ? gold : rose
    return { primary: review, secondary: game.date, color }
  }
  if (kind === 'live') {
    return {
      primary: number(online), secondary: '峰值 ' + number(peak), color: mint,
      percent: peak > 0 && online > 0 ? Math.min(100, online / peak * 100) : 0
    }
  }
  const move = change == null ? '新上榜' : change === 0 ? '持平' : (change > 0 ? '↑ ' : '↓ ') + Math.abs(change) + ' 名'
  const color = change == null ? gold : change === 0 ? quiet : change > 0 ? mint : rose
  if (kind === 'daily') return { primary: '峰值 ' + number(peak), secondary: move, color: mint, secondaryColor: color }
  return { primary: move, secondary: weeks ? '连榜 ' + weeks + ' 周' : '', color }
}

// 两个渲染器使用完全相同的卡片、折行与位置，只有封面区域会触发图片请求。
export function chartsLayout ({ kind, title, stamp, count, groups }, renderScale, country) {
  const annual = kind === 'year'
  const live = kind === 'live'
  const ranked = !!legends[kind]
  const key = annual ? 4 : kind === 'month' ? 2 : live || kind === 'daily' ? 0 : 1
  const accent = annual ? gold : kind === 'month' ? paper.keys[4] : paper.keys[key]
  const surface = tabs[key]
  const games = groups.flatMap(group => group.games)
  const columns = gridColumns(games.length)
  const cards = []
  const cells = []
  const headings = []
  const lists = []
  let y = annual ? 313 : 151

  function heading (label, detail, color = surface) {
    headings.push({ label, detail, color, y: y + 25 })
    y += 68
  }

  function cardRow (row, featured = false) {
    const podium = featured && row.length === 3
    const cols = featured ? row.length : columns
    const w = (inner - gap * (cols - 1)) / (podium ? 3.12 : cols)
    const stacked = kind === 'daily' && !featured && w < 180
    const meta = annual ? 0 : live ? (featured ? 43 : 52)
      : featured ? 34 : stacked ? 46 : 26
    let x = pad + (cols - row.length) * (w + gap) / 2
    const tiles = row.map(game => {
      const lead = featured && game.rank === 1
      const shift = podium && !lead ? 12 : 0
      const size = lead && podium ? w * 1.12 : w
      const art = Math.round(size * 215 / 460)
      const font = featured ? lead ? 20 : 18 : 14
      const lines = wrap(game.name, (size - (lead ? 57 : 18)) / font * 1.09, featured ? 2 : 3)
      const tile = {
        ...game, ...stats(game, kind), lines, font, featured, lead,
        x, y: y + shift, w: size, art, meta, shift, stacked
      }
      x += size + gap
      return tile
    })
    const h = Math.max(...tiles.map(t => t.shift + t.art + t.lines.length * (featured ? 26 : 19))) +
      meta + (featured ? 57 : 48)
    for (const tile of tiles) cards.push({ ...tile, h: h - tile.shift })
    y += h + gap
  }

  function list (items) {
    if (!items.length) return
    const top = y + 4
    y = top + 6
    const cols = annual ? 4 : 3
    const w = (inner - 28 - (cols - 1) * 26) / cols
    for (let i = 0; i < items.length; i += cols) {
      const row = items.slice(i, i + cols).map((game, j) => {
        const cost = Math.min(90, Math.max(48, game.current.length * 8.5))
        const textWidth = w - (ranked ? 36 : 0) - cost - 9
        const lines = wrap(game.name, textWidth / (annual ? 14 : 15) * 1.08, 3)
        return {
          ...game, ...stats(game, kind), lines, cost, textWidth,
          x: pad + 14 + j * (w + 26), y, w, divider: j < cols - 1 && i + j + 1 < items.length
        }
      })
      const h = Math.max(...row.map(c => c.lines.length)) * 20 + (annual ? 26 : 42)
      for (const cell of row) cells.push({ ...cell, h: Math.max(56, h) })
      y += Math.max(56, h)
    }
    lists.push({ top, h: y + 6 - top })
    y += 24
  }

  if (ranked) {
    // 只调整领奖台的显示顺序，所有排名、升降仍按 Steam 原榜计算。
    const top = games.slice(0, 3)
    cardRow(top.length === 3 ? [top[1], top[0], top[2]] : top, true)
    const end = Math.min(games.length, 3 + columns * 3)
    if (end > 3) {
      heading(end === 4 ? '第 4 名' : `第 4–${end} 名`, legends[kind][0])
      for (const row of gridRows(games.slice(3, end), columns)) cardRow(row)
    }
    if (end < games.length) {
      heading(end + 1 === games.length ? `第 ${games.length} 名` : `第 ${end + 1}–${games.length} 名`, legends[kind][1])
      list(games.slice(end))
    }
  } else {
    for (const group of groups) {
      const { label, count, games } = group
      const visible = games.length < count ? `展示 ${games.length} / ${count} 款` : count + ' 款'
      heading(annual ? label : label + '  热门新品', visible, tierColors[label])
      const end = columns * (annual && label === '铂金级' ? 2 : 1)
      for (const row of gridRows(games.slice(0, end), columns)) cardRow(row)
      list(games.slice(end))
    }
  }

  const height = y + 85 - (cells.length ? 18 : gap)
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1), 15500 / height,
    Math.sqrt(16000000 / (width * height)))
  const region = country === 'CN' ? '国区' : country
  const total = `共 ${count} 款` + (games.length < count ? ` · 展示 ${games.length} 款` : '')
  const footer = `${total} · ${region}现价` + (games.some(g => g.current === '—') ? '（— 暂无报价）' : '')
  const hero = annual && (games.find(g => g.hero) || games[0])
  return {
    kind, title, stamp, annual, live, ranked, accent, background: paper.bg, surface, width, height, scale,
    cards, cells, lists, headings, footer, hero, laurel, subtitle: (ranked ? '前 ' : '') + games.length + ' 款'
  }
}
