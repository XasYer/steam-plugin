import { gridColumns, gridRows } from '../layout/grid.js'
import { wrapWords } from '../layout/text.js'
import { banner, dark, footer, frame, page, paper, tabs } from './manual.js'

export const { ink, sub: muted } = paper
export const mint = paper.keys[0]

// 左侧保留双昵称和头像。标题与账号并排，避免封面墙上方多出一行。
export function gamePage (name, title, subtitle, width, owner) {
  const { p } = page(name, width)
  const end = banner(p, 126)
  p.icon('steam', 32, 25, 43, dark, '#ffda72')
  const right = owner ? Math.min(end - 166, 96 + Array.from(title).length * 38) : end
  p.text(title, 90, 47, right - 90, 37, dark, true, 'left', 23)
  p.text(subtitle, 34, 96, end - 34, 20, dark, true, 'left', 15)
  if (owner) {
    const left = Math.max(right + 18, end - 262)
    const x = left + (owner.avatar ? 79 : 22)
    p.rect(left, 22, 2, 49, '#916035')
    if (owner.avatar) {
      p.rect(left + 16, 19, 55, 55, dark, 28)
      p.image(owner.avatar, left + 18, 21, 51, 51, 26)
    }
    p.text(owner.name, x, owner.steamName ? 33 : 46, end - x, 22, dark, true, 'left', 16)
    p.text(owner.steamName, x, 61, end - x, 18, dark, false, 'left', 14)
  }
  return p
}

export function gameFooter (p, y, note) {
  return footer(p, paper, y + 44, note)
}

export function section (p, y, title, detail, icon = 'playing', color = tabs[0]) {
  frame(p, paper, 32, y + 19, p.width - 64, 48, color, 12)
  p.icon(icon, 49, y + 30, 26, dark)
  p.text(title, 88, y + 43, p.width / 2 - 94, 23, dark, true, 'left', 17)
  p.text(detail, p.width / 2, y + 43, p.width / 2 - 52, 18, dark, true, 'right', 14)
  return y + 85
}

export function gameWidth (count) {
  return Math.max(920, 48 + gridColumns(count) * 278)
}

export function coverTitle (p, name, x, top, width) {
  const title = wrapWords(name, (width - 30) / 17, 2)
  title.forEach((line, i) => p.text(line, x + 15, top + 28 + (i - (title.length - 1) / 2) * 23,
    width - 30, title.length === 1 ? 22 : 18, ink, true, 'left', 15))
}

// 描边放在图片外侧，取色只影响卡片内页。图片请求失败也保留相同的文字区。
export function cover (p, game, x, y, w, h, art, side = 'right') {
  const r = side === 'right' ? 18 : 14
  p.rect(x + 1, y + 1, w + 4, h + 4, ink, r + 2)
  p.rect(x - 2, y - 2, w + 4, h + 4, ink, r + 2)
  const thumb = side === 'thumb' ? Math.min(h - 24, Math.round(art * 215 / 460)) : undefined
  const inset = typeof art === 'object' ? art : thumb ? { x: 12, y: (h - thumb) / 2, w: art, h: thumb, r: 9 } : null
  p.image(game.image, x, y, w, h, r, {
    cover: side, paper: true, art: inset ? inset.w : art, inset, fallback: game.fallback
  })
}

export function coverGrid (p, games, y, infoHeight, draw, columns = gridColumns(games.length)) {
  const w = Math.min(430, (p.width - 48) / columns - 16)
  const art = Math.round(w * 215 / 460)
  let i = 0
  for (const row of gridRows(games, columns)) {
    let x = (p.width - (w + 16) * row.length + 16) / 2
    for (const game of row) {
      cover(p, game, x, y, w, art + infoHeight, art, 'top')
      draw(game, x, y + art, w, i++)
      x += w + 16
    }
    y += art + infoHeight + 16
  }
  return y - (games.length ? 16 : 0)
}

// 愿望单、订阅清单和降价通知共用折扣、原价与现价的排列方式。
export function priceRow (p, card, x, y, w) {
  const { hero, current, original, discount, regular } = card
  const badge = hero ? 79 : 56
  const h = hero ? 34 : 27
  if (discount) {
    p.rect(x, y - h / 2, badge, h, tabs[0], 7, true)
    p.text(discount, x, y, badge, hero ? 22 : 16, mint, true, 'center', 13)
    if (original) p.text('原价 ' + original, x + badge + 8, y, w * 0.6 - badge - 12, hero ? 17 : 15, muted, false, 'left', 12)
  } else if (regular) p.text('原价', x, y, w * 0.42, 16, muted)
  const room = discount ? w * 0.4 : w * 0.58
  p.text(current, x + w - room, y, room, hero ? 33 : 23, ink, true, 'right', 13)
}
