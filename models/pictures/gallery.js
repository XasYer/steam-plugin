import { gridColumns, gridRows } from '../gridColumns.js'
import { gamePage, gameFooter, cover, coverGrid, coverTitle, ink, mint, muted } from './covers.js'
import { tabs } from './manual.js'

const hours = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const time = minutes => hours.format((minutes || 0) / 60)

// 同一份展示数据提供给自定义主题和内置封面墙，私密库存没有时长字段。
export function galleryData (data, columns = gridColumns(data.games.length)) {
  const hidden = Math.max(0, data.count - data.games.length)
  const games = data.games.map((game, index) => ({
    ...game, rank: String(index + 1).padStart(2, '0'),
    hours: time(game.playtime_forever), recent: game.playtime_2weeks ? time(game.playtime_2weeks) : ''
  }))
  return {
    ...data, games, columns, hidden, rows: gridRows(games, columns),
    title: data.title || '的游戏库',
    order: (data.order || '按累计时长排列') + (hidden ? '  ·  已隐藏 ' + hidden + ' 款' : ''),
    ...(!data.summary && { playtimeForever: time(data.playtimeForever), playtime2weeks: time(data.playtime2weeks) })
  }
}

function times (p, game, x, y, w) {
  p.icon('clock', x, y - 10, 20, mint)
  p.text(game.hours + ' h', x + 26, y, w * 0.48 - 26, 19, ink, true, 'left', 13)
  if (game.recent) p.text('近两周 ' + game.recent + ' h', x + w * 0.48, y, w * 0.52, 17, mint, true, 'right', 12)
}

export function gallerySheet ({ username, steamName, games, columns, title, order, summary, count, playtimeForever, playtime2weeks, hidePlaytime }) {
  const stats = summary || '累计 ' + playtimeForever + ' 小时　·　近两周 ' + playtime2weeks + ' 小时'
  const label = title.replace(/^的/, '')
  const width = Math.max(920, 48 + columns * 316)
  const detail = hidePlaytime && count === games.length ? '不含游玩时长' : stats
  const p = gamePage('inventory', label, count + ' 款游戏　·　' + detail, width, { name: username, steamName })
  if (games.length === 1) {
    const [game] = games
    cover(p, game, 32, 151, 856, 239, 514)
    p.text('AppID ' + game.appid, 60, 196, 346, 18, muted)
    p.text(game.name || 'App ' + game.appid, 60, 264, 352, 34, ink, true, 'left', 18)
    if (!hidePlaytime) times(p, game, 60, 341, 344)
    return gameFooter(p, 390, label + '　·　' + order)
  }
  const y = coverGrid(p, games, 151, hidePlaytime ? 91 : 122, (game, x, top, w) => {
    coverTitle(p, game.name || 'App ' + game.appid, x, top, w)
    p.rect(x + 15, top + 55, 48, 25, tabs[4], 6, true)
    p.text(game.rank, x + 15, top + 68, 48, 16, ink, true, 'center', 12)
    p.text('AppID ' + game.appid, x + 75, top + 68, w - 90, 16, muted)
    if (!hidePlaytime) times(p, game, x + 15, top + 100, w - 30)
  }, columns)
  return gameFooter(p, y, label + '　·　' + order)
}
