import { gridColumns, gridRows } from './gridColumns.js'

// 图例与卡片上的排名使用同一组颜色，封面取色只影响卡片本身。
const colors = ['#88eed2', '#94bfff', '#ffca83', '#c7adff', '#ff9ead']
const otherColor = '#a6b6bf'
const rank = n => String(n).padStart(2, '0')
const hours = minutes => (minutes / 60).toFixed(1)

function duration (minutes) {
  if (!minutes) return '暂无时长'
  if (minutes < 60) return minutes + ' 分钟'
  const rest = minutes % 60
  return Math.floor(minutes / 60) + ' 小时' + (rest ? ' ' + rest + ' 分钟' : '')
}

function distribution (games, total) {
  if (!total) return []
  const parts = games.slice(0, colors.length).filter(g => g.minutes > 0).map((game, i) => ({
    label: rank(i + 1), color: colors[i], minutes: game.minutes
  }))
  const rest = total - parts.reduce((sum, part) => sum + part.minutes, 0)
  if (rest > 0) parts.push({ label: '其他', color: otherColor, minutes: rest })
  // 以 0.1% 为单位，按余数分配舍入误差，保证图例合计为 100%。
  const units = parts.map(p => Math.floor(p.minutes * 1000 / total))
  const remaining = 1000 - units.reduce((sum, n) => sum + n, 0)
  const order = parts.map((p, i) => ({ i, remainder: p.minutes * 1000 % total }))
  order.sort((a, b) => b.remainder - a.remainder)
  for (const { i } of order.slice(0, remaining)) units[i]++
  const available = 852 - (parts.length - 1) * 5
  let left = 34
  return parts.map((part, i) => {
    const width = available * part.minutes / total
    const segment = { ...part, left, width, share: units[i] ? units[i] / 10 + '%' : '<0.1%' }
    left += width + 5
    return segment
  })
}

const tileSizes = {
  2: { gap: 18, details: 96, titleSize: 26 },
  3: { gap: 18, details: 96, titleSize: 22 },
  4: { gap: 14, details: 110, titleSize: 20 },
  5: { gap: 12, details: 100, titleSize: 18 },
  6: { gap: 10, details: 94, titleSize: 18 }
}

function tileMetrics (columns) {
  if (columns === 1) return { gap: 18 }
  const { gap, details, titleSize } = tileSizes[columns]
  const cardWidth = (852 + gap) / columns - gap
  const coverHeight = columns === 2 ? 174 : Math.round(cardWidth * 215 / 460)
  return { gap, cardWidth, coverHeight, cardHeight: coverHeight + details, titleSize }
}

export function recentLayout ({ games, total, count }, renderScale) {
  const width = 920
  const single = count === 1
  const parts = single ? [] : distribution(games, total)
  const heroY = single ? 131 : parts.length ? 222 : 154
  // 第一款已占用横幅，只有余下的封面参与选列。
  const columns = gridColumns(games.length - 1)
  const { gap, cardWidth, coverHeight, cardHeight, titleSize } = tileMetrics(columns)
  const top = heroY + 232 + gap
  const cards = games.map((game, i) => {
    const short = columns >= 3 && i > 0
    const minutes = game.minutes
    const recent = short && minutes >= 60 ? hours(minutes) + ' h' : duration(minutes)
    const lifetime = game.playtime_forever
    const item = {
      name: game.name || 'AppID ' + game.appid, image: game.image, rank: rank(i + 1),
      color: parts.length ? colors[i] || otherColor : otherColor, recent,
      lifetime: Number.isFinite(lifetime) && lifetime >= 0 ? '累计 ' + hours(lifetime) + (short ? ' h' : ' 小时') : ''
    }
    // 仅展示两款时用两个横幅，避免第二款单独占半行。
    if (!i || games.length === 2) return {
      ...item, top: i ? top : heroY, left: 34, width: 852, height: 232, hero: true,
      label: i || single || !total ? '近两周游玩' : '近两周玩得最多',
      share: parts[i]?.label === item.rank ? '占 ' + parts[i].share : ''
    }
    return { ...item, width: cardWidth, height: cardHeight, titleSize }
  })
  if (columns > 1) {
    for (const [row, items] of gridRows(cards.slice(1), columns).entries()) {
      const offset = (columns - items.length) / 2
      for (const [col, card] of items.entries()) {
        card.left = 34 + (offset + col) * (cardWidth + gap)
        card.top = top + row * (cardHeight + gap)
      }
    }
  }
  const last = cards.at(-1)
  const height = last.top + last.height + 30
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1),
    15500 / height, Math.sqrt(16000000 / (width * height)))
  const hidden = count - games.length
  return {
    width, height, scale, parts, cards, columns, single, coverHeight,
    duration: duration(total), summary: count + ' 款游戏' + (hidden ? '  ·  已隐藏 ' + hidden + ' 款' : '')
  }
}
