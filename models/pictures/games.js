import * as cards from './covers.js'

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
  const p = cards.gamePage('roll', '今天玩什么', '从 ' + total + ' 款库存游戏中随机抽取 ' + games.length + ' 款', cards.gameWidth(rest.length), owner)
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
