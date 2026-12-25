// 两种渲染器使用相同的卡片尺寸、展示顺序和缩放限制。
export function pushLayout (card, renderScale) {
  const width = 830
  const layout = { width }
  switch (card.kind) {
    case 'hero':
      layout.height = 226
      break
    case 'compact':
      layout.height = 152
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
      layout.height = 104 + Math.ceil(games.length / columns) * layout.rowHeight
    }
  }
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1))
  layout.scale = Math.min(scale, 15500 / layout.height, Math.sqrt(16000000 / (width * layout.height)))
  return layout
}
