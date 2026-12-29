import { gamePage, gameFooter, gameWidth, section, coverGrid, muted, white, mint } from './games.js'
import { wrap } from '../storeLayout.js'

function offer (p, price, x, cy, w, large = false) {
  const badge = large ? 83 : 61
  const h = large ? 35 : 27
  if (price.discount) {
    p.rect(x, cy - h / 2, badge, h, '#b8ee9f', 7, true)
    p.text(price.discount, x, cy, badge, large ? 21 : 16, '#133719', true, 'center', 13)
    if (price.original) {
      p.text('原价 ' + price.original, x + badge + 10, cy, w * 0.62 - badge - 15, large ? 18 : 15, muted, false, 'left', 12)
    }
  } else if (price.note) p.text(price.note, x, cy, w * 0.57, large ? 20 : 16, muted)
  p.text(price.current, x + w * 0.62, cy, w * 0.38, large ? 34 : 22, white, true, 'right', 13)
}

export function packSheet (pack) {
  const { kind, code, name, country, price, count, games } = pack
  const title = 'Steam ' + kind
  const region = country === 'CN' ? '国区' : country
  const subtitle = [code, region, count && '包含 ' + count + ' 项内容'].filter(Boolean).join('　·　')
  const p = gamePage('store-pack', title, subtitle, gameWidth(games.length), null, '#8db8ff')
  const w = p.width - 64
  const h = Math.round(w * 0.3)
  const room = Math.round(w * 0.41)
  p.image(pack.image, 32, 151, w, h, 21, { cover: 'right', art: w * 0.61, fallback: pack.fallback })
  p.icon('box', 60, 177, 25, mint)
  p.text(kind + '价格', 95, 190, room - 36, 20, mint, true)
  const lines = wrap(name, room / 33, 2)
  lines.forEach((line, i) => p.text(line, 60, 151 + h * 0.42 + (i - (lines.length - 1) / 2) * 40, room, 33, white, true, 'left', 20))
  offer(p, price, 60, 151 + h - 76, room, true)
  p.text([price.saving, price.discount && price.note].filter(Boolean).join('　·　'), 60, 151 + h - 30, room, 17, mint)
  let y = 151 + h
  if (games.length === 1) {
    const game = games[0]
    p.rect(32, y + 18, w, 83, '#1b3046', 15)
    p.text(game.name, 52, y + 59, w - 435, 21, white, true)
    if (game.appid) p.text('AppID ' + game.appid, 55 + w - 430, y + 59, 191, 16, muted)
    p.text('单独购买 ' + game.price.current, w - 190, y + 59, 195, 18, mint, true, 'right', 13)
    y += 101
  } else if (games.length) {
    y = section(p, y, '包含内容', '单独购买价格', 'playing')
    y = coverGrid(p, games, y, 130, (game, x, top, width) => {
      const title = wrap(game.name, (width - 30) / 18, 2)
      title.forEach((line, i) => p.text(line, x + 15, top + 26 + (i - (title.length - 1) / 2) * 23,
        width - 30, title.length === 1 ? 22 : 18, white, true, 'left', 15))
      if (game.appid) p.text('AppID ' + game.appid, x + 15, top + 65, width - 30, 16, muted)
      offer(p, game.price, x + 15, top + 100, width - 30)
    })
  }
  return gameFooter(p, y, count > games.length ? '已隐藏 ' + (count - games.length) + ' 项' : '价格以 Steam 商店为准')
}
