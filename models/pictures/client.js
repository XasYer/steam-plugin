import { gridColumns } from '../layout/grid.js'
import { gamePage, gameFooter, section, gameWidth, coverGrid, ink, muted, mint } from './covers.js'
import { paper, tabs } from './manual.js'

function bytes (value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  let i = 0
  while (n >= 1024 ** (i + 1) && i < units.length - 1) i++
  return +(n / 1024 ** i).toFixed(2) + ' ' + units[i]
}

function progress (game) {
  const downloaded = Math.max(0, Number(game.bytes_downloaded) || 0)
  const target = Number(game.bytes_to_download)
  const pct = target > 0 ? Math.min(1, downloaded / target) : null
  const status = game.download_paused ? '已暂停' : pct === 1 ? '已下载'
    : game.changing ? '下载中' : game.queue_position >= 0 ? '排队中' : '待更新'
  const amount = bytes(downloaded) + (target > 0 ? ' / ' + bytes(target) : '')
  return { status, amount, pct }
}

export function clientSheet (groups, available) {
  const visible = groups.reduce((n, g) => n + g.games.length, 0)
  const width = gameWidth(visible)
  const total = groups.reduce((n, g) => n + g.count, 0)
  const free = available != null ? '　·　可用空间 ' + bytes(available) : ''
  const p = gamePage('client', '客户端游戏列表', '共 ' + total + ' 款游戏' + free, width)
  const colors = [tabs[4], tabs[0], tabs[1]]
  let y = 135
  groups.forEach(({ title, games, count, icon }, index) => {
    if (!games.length) return
    const detail = `${count} 款` + (games.length < count ? '　·　展示 ' + games.length + ' 款' : '')
    y = section(p, y, title, detail, icon, colors[index])
    y = coverGrid(p, games, y, index ? 86 : 148, (game, x, top, w) => {
      p.text(game.name, x + 15, top + 19, w - 30, 22, ink, true, 'left', 17)
      p.text('AppID ' + game.appid, x + 15, top + 54, w - 114, 16, muted, false, 'left', 13)
      if (index) {
        if (game.running) p.text('运行中', x + w - 97, top + 54, 82, 17, mint, true, 'right')
        return
      }
      const { status, amount, pct } = progress(game)
      const color = game.download_paused ? paper.keys[2] : mint
      p.text(status, x + w - 94, top + 54, 79, 17, color, true, 'right')
      p.rect(x + 15, top + 81, w - 30, 9, '#302e3025', 5, true)
      if (pct > 0) p.rect(x + 15, top + 81, (w - 30) * pct, 9, color, 5, true)
      p.text(amount, x + 15, top + 117, w - 93, 16, ink, false, 'left', 12)
      if (pct != null) p.text(Math.floor(pct * 100) + '%', x + w - 75, top + 117, 60, 18, color, true, 'right')
    }, Math.min(games.length, gridColumns(visible)))
  })
  return gameFooter(p, y, groups[0].count ? '更新进度按已下载的数据量计算' : '按客户端安装状态分组')
}
