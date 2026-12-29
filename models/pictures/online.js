import moment from 'moment'
import { wrapLines } from './sheet.js'
import { cover, gamePage, gameFooter, mint, muted, ink } from './covers.js'

export function onlineSheet ({ name, appid, players, image, fallback }) {
  const p = gamePage('online', '当前在线人数', 'Steam　·　AppID ' + appid, 920)
  cover(p, { image, fallback }, 32, 151, 856, 239, 514)
  const lines = wrapLines(name || 'Steam 游戏', 352, 30, 2)
  lines.forEach((line, i) => p.text(line, 59, 215 + (i - (lines.length - 1) / 2) * 36, 352, 30, ink, true, 'left', 19))
  p.text(Number(players).toLocaleString('en-US'), 56, 296, 350, 57, mint, true, 'left', 30)
  p.icon('pulse', 60, 344, 22, mint)
  p.text('正在游戏', 92, 355, 280, 18, muted)
  return gameFooter(p, 390, '在线人数　·　' + moment().format('YYYY-MM-DD HH:mm:ss'))
}
