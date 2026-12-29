import moment from 'moment'
import { Sheet, wrapLines } from './sheet.js'
import { base, mint, muted, white } from './games.js'

export function onlineSheet ({ name, appid, players, image, fallback }) {
  const p = new Sheet('online', 984, base)
  p.image(image, 20, 20, 944, 286, 20, { cover: 'right', art: 590, fallback })
  p.icon('steam', 49, 47, 34, white)
  p.text('当前在线人数', 96, 64, 245, 22, white, true)
  const lines = wrapLines(name || 'Steam 游戏', 362, 28, 2)
  lines.forEach((line, i) => p.text(line, 49, 136 + (i - (lines.length - 1) / 2) * 36, 365, 28, white, true, 'left', 19))
  p.text(Number(players).toLocaleString('en-US'), 46, 218, 364, 59, mint, true, 'left', 33)
  p.icon('pulse', 50, 261, 22, muted)
  p.text('Steam　·　AppID ' + appid, 81, 272, 310, 17, muted)
  p.text('steam-plugin', 26, 338, 180, 16, muted, true)
  p.text(moment().format('YYYY-MM-DD HH:mm:ss'), 435, 338, 522, 16, muted, false, 'right')
  return p.finish(368)
}
