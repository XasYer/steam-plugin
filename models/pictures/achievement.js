import { cover, gamePage, gameFooter, ink, mint, muted, section } from './covers.js'
import { frame, paper } from './manual.js'

function summary (p, layout) {
  const { heading, kind, hero, fallback, dividers, ring } = layout
  cover(p, { image: hero, fallback }, 36, 151, 928, 174, 526)
  const icon = kind === 'global' ? 'globe' : kind === 'stats' ? 'graph' : 'trophy'
  p.icon(icon, 60, 174, 25, mint)
  p.text('AppID ' + layout.appid, 96, 187, 325, 18, mint, true)
  heading.forEach((line, i) => p.text(line, 59, 258 + (i - (heading.length - 1) / 2) * 41,
    416, heading.length > 1 ? 32 : 38, ink, true, 'left', 22))

  frame(p, paper, 36, 346, 928, 136)
  for (const x of dividers) p.rect(x, 378, 2, 74, paper.line)
  if (ring) {
    p.ring(63, 368, 94, ring.ratio * 100, mint, paper.off, 8)
    p.text(ring.text, 73, 415, 74, 21, mint, true, 'center', 14)
  }
}

function badge (p, { badge, x, y, size }) {
  if (!badge) return
  const left = x + size - 15
  const top = y + size - 16
  p.rect(left - 2, top - 2, 24, 24, paper.panel, 12, true)
  p.rect(left, top, 20, 20, badge === 'lock' ? muted : mint, 10, true)
  p.icon(badge, left + 3, top + 3, 14, paper.panel)
}

export function achievementSheet ({ layout }) {
  const { kind, width, count, title, owner, cards, headings, images, labels, marks, bars, height } = layout
  const scope = kind === 'global' ? '全球玩家' : kind === 'stats' ? '个人记录' : '个人进度'
  const p = gamePage('achievement', title, scope + '　·　共 ' + count + ' 项', width, owner)
  summary(p, layout)
  for (const h of headings) section(p, h.y, h.title, h.note, h.icon, h.color)
  // 已解锁项按图标取色。未解锁项使用灰色图标，缺图项也保留勾选或锁定标记。
  const tinted = new Set()
  for (const image of images) {
    const { x, y, size, card } = image
    const r = size * 0.19
    if (card) {
      tinted.add(card)
      const slot = { x: x - card.x, y: y - card.y, w: size, h: size, r }
      cover(p, { image: image.source, fallback: image.fallback }, card.x, card.y, card.w, card.h, slot, 'thumb')
    } else p.image(image.source, x, y, size, size, r, { fallback: image.fallback, locked: image.badge === 'lock' })
    badge(p, image)
  }
  for (const card of cards) {
    if (!tinted.has(card)) frame(p, paper, card.x, card.y, card.w, card.h, kind === 'personal' ? paper.off : paper.panel)
  }
  for (const { x, y, w, filled, color } of bars) {
    p.rect(x, y, w, 7, '#302e3026', 4, true)
    p.rect(x, y, filled, 7, color, 4, true)
  }
  for (const m of marks) p.icon(m.key, m.x, m.y, m.size, m.color)
  for (const t of labels.slice(0, -1)) {
    p.text(t.value, t.x, t.y, t.w, t.size, t.color, t.bold, t.align, Math.min(13, t.size))
  }
  return gameFooter(p, height - 85, layout.footer)
}
