import * as cards from './covers.js'
import { Sheet, mix } from './sheet.js'
import { gridColumns, gridRows } from '../gridColumns.js'
import { wrap } from '../storeLayout.js'

export const white = '#f4f8ff'
export const muted = '#bdcdde'
export const mint = '#87edd0'
export const base = '#101d2c'

export function gamePage (name, title, subtitle, width, owner, accent = mint) {
  const p = new Sheet(name, width, base)
  p.rect(0, 0, width, 236, { from: mix(base, accent, 0.14), to: base, vertical: true })
  p.icon('steam', 32, 32, 49, white, '#183044')
  p.text(title, 98, 56, width * 0.56 - 100, 38, white, true)
  p.text(subtitle, 33, 114, width - 66, 20, muted)
  if (owner) {
    const end = width - (owner.avatar ? 106 : 32)
    const w = width * 0.36
    p.text(owner.name, end - w, owner.steamName ? 42 : 55, w, 23, white, true, 'right')
    p.text(owner.steamName, end - w, 72, w, 18, muted, false, 'right')
    if (owner.avatar) {
      p.rect(width - 91, 25, 60, 60, mix(base, accent, 0.53), 30)
      p.image(owner.avatar, width - 89, 27, 56, 56, 28)
    }
  }
  return p
}

export function gameFooter (p, y, note) {
  p.text('steam-plugin', 33, y + 34, 154, 16, muted, true)
  p.text(note, 200, y + 34, p.width - 232, 16, muted, false, 'right')
  return p.finish(y + 70)
}

export function section (p, y, title, detail, icon = 'playing', accent = mint) {
  p.icon(icon, 33, y + 25, 26, accent)
  p.text(title, 70, y + 38, p.width / 2 - 76, 24, white, true)
  p.text(detail, p.width / 2, y + 38, p.width / 2 - 32, 18, muted, false, 'right')
  return y + 74
}

export function gameWidth (count) {
  return Math.max(920, 48 + gridColumns(count) * 278)
}

// 为长名称留出两行，避免标题挤占下方的价格、标签和 AppID。
export function coverTitle (p, name, x, top, width) {
  const title = wrap(name, (width - 30) / 17, 2)
  title.forEach((line, i) => p.text(line, x + 15, top + 26 + (i - (title.length - 1) / 2) * 23,
    width - 30, title.length === 1 ? 22 : 18, white, true, 'left', 15))
}

// 以实际展示的游戏数计算列数，最后一行居中，避免一个封面占满整行。
export function coverGrid (p, games, y, infoHeight, draw, columns = gridColumns(games.length)) {
  const w = Math.min(430, (p.width - 48) / columns - 16)
  const art = Math.round(w * 215 / 460)
  let i = 0
  for (const row of gridRows(games, columns)) {
    let x = (p.width - (w + 16) * row.length + 16) / 2
    for (const game of row) {
      p.image(game.image, x, y, w, art + infoHeight, 17, { cover: 'top', art, fallback: game.fallback })
      draw(game, x, y + art, w, i++)
      x += w + 16
    }
    y += art + infoHeight + 16
  }
  return y - (games.length ? 16 : 0)
}

function duration (minutes) {
  if (!minutes) return '未游玩'
  if (minutes < 60) return minutes + ' 分钟'
  return +(minutes / 60).toFixed(1) + ' 小时'
}

function rollTime (p, game, x, y, w) {
  p.icon('clock', x, y - 10, 20, cards.mint)
  p.text(duration(game.playtime_forever), x + 26, y, w / 2 - 26, 19, cards.ink, true, 'left', 14)
  if (game.playtime_2weeks) {
    p.text('近两周 ' + duration(game.playtime_2weeks), x + w / 2, y, w / 2, 17, cards.muted, false, 'right', 13)
  }
}

export function rollSheet ({ games, total, owner }) {
  const [first, ...rest] = games
  const p = cards.gamePage('roll', '今天玩什么', '从 ' + total + ' 款库存游戏中随机抽取 ' + games.length + ' 款', gameWidth(rest.length), owner)
  const w = p.width - 64
  const h = Math.round(w * 0.285)
  const left = w * 0.41
  cards.cover(p, first, 32, 153, w, h, w * 0.61)
  p.icon('shuffle', 61, 178, 26, cards.mint)
  p.text('随机首选', 98, 191, 180, 20, cards.mint, true)
  p.text(first.name, 60, 153 + h * 0.43, left, 36, cards.ink, true, 'left', 21)
  p.text('AppID ' + first.appid, 61, 153 + h * 0.43 + 43, left, 17, cards.muted)
  rollTime(p, first, 61, 153 + h - 40, left)
  let y = 153 + h
  if (rest.length) {
    y = cards.section(p, y, '其他候选', rest.length + ' 款')
    y = cards.coverGrid(p, rest, y, 116, (game, x, top, w) => {
      p.text(game.name, x + 16, top + 18, w - 32, 24, cards.ink, true, 'left', 18)
      p.text('AppID ' + game.appid, x + 16, top + 50, w - 32, 16, cards.muted)
      rollTime(p, game, x + 16, top + 85, w - 32)
    })
  }
  return cards.gameFooter(p, y, '随机推荐　·　时长为累计游玩时间')
}

export function discoverySheet ({ games, total, skipped, country, owner }) {
  const region = country === 'CN' ? '国区' : country
  const summary = `${region}　·　队列共 ${total} 款　·　已跳过 ${skipped} 款`
  const p = cards.gamePage('discovery', '探索队列', summary, cards.gameWidth(games.length), owner)
  const y = cards.coverGrid(p, games, 150, 139, (game, x, top, w, i) => {
    const { price, tags, appid } = game
    const badge = String(i + 1).padStart(2, '0')
    const artY = top - Math.round(w * 215 / 460)
    p.rect(x + 9, artY + 9, 48, 34, cards.ink, 9, true)
    p.rect(x + 11, artY + 11, 44, 30, '#ffe082', 7, true)
    p.text(badge, x + 10, artY + 26, 46, 18, cards.ink, true, 'center', 14)
    cards.coverTitle(p, game.name, x, top, w)
    // 空间不足时保留完整的前几个标签，避免最后一个词只显示一半。
    let count = tags.length
    while (count > 1 && wrap(tags.slice(0, count).join(' · '), (w - 30) / 14, 2).length > 1) count--
    p.text(count ? tags.slice(0, count).join(' · ') : game.kind, x + 15, top + 61, w - 30, 16, cards.muted, false, 'left', 14)
    p.text('AppID ' + appid, x + 15, top + 84, w - 30, 15, cards.muted)
    if (price.discount) {
      p.rect(x + 15, top + 98, 65, 28, '#b5e6c9', 6, true)
      p.text(price.discount, x + 15, top + 112, 65, 17, cards.mint, true, 'center', 13)
      p.text(price.original, x + 89, top + 112, w * 0.61 - 95, 16, cards.muted, false, 'left', 12)
    } else p.text(price.note, x + 15, top + 112, w * 0.5, 16, cards.muted)
    p.text(price.current, x + w * 0.61, top + 111, w * 0.39 - 15, 23, cards.ink, true, 'right', 14)
  })
  return cards.gameFooter(p, y, total > games.length ? '按队列顺序展示前 ' + games.length + ' 款' : '按 Steam 探索队列顺序排列')
}
