import { gamePage, gameFooter, ink } from './covers.js'
import { gridColumns, gridRows } from '../layout/grid.js'

// 先给长时游戏分配大海报。总面积额外增加不超过一半，长库存最多多占 24 个单元格。
function highlights (games, columns) {
  if (columns < 4) return []
  const spans = []
  let budget = Math.min(24, Math.floor(games.length / 2))
  for (const game of games) {
    if (!(game.size >= 3) || budget < 3) break
    const span = !spans.length && game.size >= 5 && columns >= 5 ? 3 : 2
    spans.push(span)
    budget -= span * span - 1
  }
  return spans
}

// 每列记录下一个空位。大海报放不下时用普通海报补齐缺口，其余行沿用通用的末行均分。
export function posterSlots (games, columns) {
  const spans = highlights(games, columns)
  const heights = Array(columns).fill(0)
  const slots = []
  let featured = 0
  let next = spans.length
  while (featured < spans.length || heights.some(h => h !== heights[0])) {
    const row = Math.min(...heights)
    const col = heights.indexOf(row)
    const size = spans[featured]
    const fits = size && col + size <= columns && heights.slice(col, col + size).every(h => h === row)
    const span = fits ? size : 1
    const game = fits ? games[featured++] : games[next++]
    slots.push({ game, col, row, span })
    heights.fill(row + span, col, col + span)
  }
  let row = heights[0]
  for (const items of gridRows(games.slice(next), columns)) {
    const start = (columns - items.length) / 2
    items.forEach((game, i) => slots.push({ game, col: start + i, row, span: 1 }))
    row++
  }
  return { slots, rows: row }
}

function time (minutes) {
  if (typeof minutes === 'string' && minutes.endsWith('h')) return minutes
  return ((minutes || 0) / 60).toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' 小时'
}

export function posterSheet ({ data, username, steamName, avatar, count, playtimeForever, playtime2weeks }) {
  const columns = gridColumns(data.length)
  const { slots, rows } = posterSlots(data, columns)
  const width = Math.max(800, 54 + 239 * columns)
  const step = (width - 54) / columns
  const summary = `共 ${count} 款　·　累计 ${time(playtimeForever)}　·　近两周 ${time(playtime2weeks)}`
  const p = gamePage('posters', '库存海报', summary, width, { name: username, steamName, avatar })
  for (const { game, col, row, span } of slots) {
    const w = span * step - 10
    const x = 32 + col * step
    const y = 150 + row * step * 1.5
    const h = span * step * 1.5 - 10
    p.rect(x, y, w + 4, h + 4, ink, 14)
    p.rect(x - 2, y - 2, w + 4, h + 4, ink, 14)
    p.image(game.image, x, y, w, h, 12, {
      poster: true, title: game.title || '', fallback: game.fallback, font: Math.min(32, w * 0.075)
    })
  }
  const note = data.length < count ? '按游玩时长展示前 ' + data.length + ' 款' : '按累计游玩时长排列'
  return gameFooter(p, 140 + rows * step * 1.5, note)
}
