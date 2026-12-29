import { gridRows } from './gridColumns.js'

// 头像圆点和状态标签共用前景色，群友动态使用适合深色背景的配色。
const statusColors = {
  online: { color: '#007851', bg: '#cef8e4' },
  offline: { color: '#50627a', bg: '#e1e9f3' }
}
const groupStatusColors = {
  online: { color: '#77f1b7', bg: '#144c40' },
  offline: { color: '#cedaeb', bg: '#34455d' }
}

const scenes = ['meadow', 'forest', 'snow', 'beach']

function presenceLayout (row) {
  // 按上线时刻选景，同一次上线与离线使用相同的日间场景。
  const minute = Math.max(0, Math.floor((row.sessionStart || 0) / 60))
  const scene = scenes[(minute + Math.floor(minute / 1440)) % scenes.length]
  const { color, bg: chip } = row.online ? statusColors.online : statusColors.offline
  return {
    bg: row.online ? '#ecfaef' : '#eff3fb', ink: '#302e30', muted: '#675e54', color, chip,
    image: `${scene}-online.png`,
    nameSize: Array.from(row.names).length > 5 ? 31 : 37,
    durationSize: row.elapsed?.length > 8 ? 18 : 22
  }
}

// 两种渲染器使用相同的卡片尺寸、展示顺序和缩放限制。
export function pushLayout (card, renderScale) {
  // 新增游戏较多时扩宽画布，给家庭来源和入库时间留出完整的一行。
  const width = 830 + Math.max(0, (card.columns || 0) - 3) * 260
  const layout = { width, status: card.kind === 'group' ? groupStatusColors : statusColors }
  switch (card.kind) {
    case 'hero':
      layout.height = 226
      break
    case 'compact':
      if (card.row.type === 'status') layout.presence = presenceLayout(card.row)
      layout.height = layout.presence ? 336 : 152
      break
    case 'group':
      layout.height = 96 + card.rows.length * 148 + Math.ceil(card.states.length / 2) * 98
      break
    case 'sale':
      layout.height = card.games.length * 214
      break
    default: {
      const { columns, games, kind } = card
      const lines = { inventory: 0, wishlist: 1, family: 2 }[kind]
      layout.coverWidth = columns === 1 ? 328 : (width - 64 - (columns - 1) * 18) / columns
      layout.coverHeight = Math.round(layout.coverWidth * 215 / 460)
      layout.rowHeight = layout.coverHeight + (columns === 1 ? 24 : 84 + lines * 28)
      layout.rows = gridRows(games, columns)
      layout.height = 104 + layout.rows.length * layout.rowHeight
    }
  }
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1))
  layout.scale = Math.min(scale, 15500 / layout.height, Math.sqrt(16000000 / (width * layout.height)))
  return layout
}
