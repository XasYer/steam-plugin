import { wrapLines } from './sheet.js'
import { gridColumns, gridRows } from '../layout/grid.js'
import { ink, muted, mint, cover, gamePage, section, gameFooter } from './covers.js'
import { paper, tabs, frame } from './manual.js'

function heading (group) {
  return [group.username, group.title].filter(Boolean).join(' ') || 'Steam 列表'
}

function groupHeader (p, group, y, index) {
  if (index != null) {
    const detail = group.hidden ? '已隐藏 ' + group.hidden + ' 项' : group.games.length + ' 项'
    y = section(p, y, heading(group), detail, 'box', tabs[index % tabs.length])
  }
  const start = y
  const desc = Array.isArray(group.desc) ? group.desc : [group.desc]
  for (const value of [group.steamName && 'Steam · ' + group.steamName, ...desc]) {
    if (!value) continue
    for (const line of wrapLines(value, p.width - 70, 18, 5)) {
      p.text(line, 33, y + 11, p.width - 66, 18, muted, false, 'left', 15)
      y += 27
    }
  }
  return y === start ? y : y + 12
}

function measure (game, w, single) {
  const art = !game.noImg && game.image && !game.isAvatar ? Math.round(w * 215 / 460) : 0
  const avatar = !game.noImg && game.isAvatar && game.image
  const inset = avatar ? 94 : 17
  const infoWidth = w - inset - 17
  const meta = !single || game.appid
  const percent = game.detailPercent == null ? null : Math.max(0, Math.min(100, Number(game.detailPercent) || 0))
  const detail = wrapLines(game.detail ?? '', infoWidth, 17, 3)
  const desc = wrapLines(game.desc ?? '', infoWidth, 16, 3)
  const info = 62 + (meta ? 28 : 0) + 24 * detail.length + 23 * desc.length + (percent != null ? 20 : 0)
  const h = art + Math.max(info, avatar ? 104 : 0) + (game.price ? 46 : 0)
  return { game, h, art, avatar, inset, infoWidth, meta, percent, detail, desc }
}

function card (p, item, index, x, y, w, h) {
  const { game, art, avatar, inset, infoWidth, meta, percent, detail, desc } = item
  if (art) cover(p, game, x, y, w, h, art, 'top')
  else frame(p, paper, x, y, w, h)
  if (avatar) p.image(game.image, x + 16, y + 18, 64, 64, 15, { fallback: game.fallback })
  const left = x + inset
  let top = y + art + 30
  if (meta) {
    p.text('#' + index, left, top - 3, 84, 16, mint, true)
    if (game.appid) p.text('AppID ' + game.appid, left + 68, top - 3, infoWidth - 68, 15, muted, false, 'right')
    top += 28
  }
  p.text(game.name, left, top, infoWidth, 22, ink, true, 'left', 16)
  top += 33
  for (const line of detail) {
    p.text(line, left, top, infoWidth, 17, muted, false, 'left', 14)
    top += 24
  }
  if (percent != null) {
    p.rect(left, top - 5, infoWidth, 7, '#302e3025', 4, true)
    p.rect(left, top - 5, infoWidth * percent / 100, 7, mint, 4, true)
    top += 20
  }
  // 只允许十六进制颜色进入 CSS，避免把外部值拼入样式。
  const badge = /^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(game.descBgColor) && desc.length === 1
  if (badge) {
    const b = Math.min(infoWidth, desc[0].length * 16 + 26)
    p.rect(left, top - 12, b, 26, game.descBgColor, 7, true)
    p.rect(left, top - 12, b, 26, '#ffffff99', 7, true)
    p.text(desc[0], left + 5, top + 1, b - 10, 16, ink, true, 'center', 12)
  } else desc.forEach((line, i) => p.text(line, left, top + i * 23, infoWidth, 16, muted, false, 'left', 13))
  const price = game.price
  if (!price) return
  const cy = y + h - 31
  if (price.discount) {
    p.rect(x + 16, cy - 15, 65, 30, tabs[0], 7, true)
    p.text('−' + price.discount + '%', x + 16, cy, 65, 17, mint, true, 'center', 12)
    if (price.original) p.text('原价 ' + price.original, x + 90, cy, w - 232, 16, muted, false, 'left', 12)
  }
  p.text(price.current || price.original, x + w - 141, cy, 124, 23, ink, true, 'right', 13)
}

export function listSheet (groups, columns = gridColumns(Math.max(0, ...groups.map(g => g.games.length)))) {
  const width = Math.max(752, 50 + 355 * columns)
  const single = groups.length === 1
  const count = groups.reduce((n, item) => n + item.games.length, 0)
  const title = single ? heading(groups[0]) : 'Steam 列表'
  const hidden = single && groups[0].hidden
  const detail = single ? (hidden ? '　·　已隐藏 ' + hidden + ' 项' : '') : '　·　' + groups.length + ' 个分组'
  const p = gamePage('inventory-list', title, '共展示 ' + count + ' 项' + detail, width)
  let y = single ? 151 : 132
  for (const [index, group] of groups.entries()) {
    y = groupHeader(p, group, y, single ? null : index)
    let rank = 1
    const plain = group.games.every(item => item.noImg || item.isAvatar || !item.image)
    const cols = plain ? Math.max(1, Math.min(columns, group.games.length)) : columns
    const step = (width - 50) / cols
    for (const games of gridRows(group.games, cols)) {
      const cards = games.map(game => measure(game, step - 14, group.games.length === 1))
      const height = Math.max(...cards.map(i => i.h))
      const start = (width - step * games.length + 14) / 2
      cards.forEach((item, i) => card(p, item, rank++, start + step * i, y, step - 14, height))
      y += height + 14
    }
    y -= group.games.length ? 14 : 0
  }
  return gameFooter(p, y, single ? title : '分组列表　·　共 ' + count + ' 项')
}
