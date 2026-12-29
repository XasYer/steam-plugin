import { gamePage, gameFooter, section, coverGrid, white, muted, mint } from './games.js'
import { wrapLines } from './sheet.js'

const blue = '#9ec8ff'
const pink = '#ffa8cb'

function chapters (p, games, y, positions) {
  return coverGrid(p, games, y, positions ? 94 : 78, (game, x, top, w, i) => {
    const color = positions ? (i ? pink : blue) : game.done ? mint : muted
    const state = positions ? (i ? '历史最远' : '最后保存') : game.done ? '已收集' : '未收集'
    p.text(game.name, x + 15, top + 17, w - 30, positions ? 25 : 21, white, true, 'left', 16)
    const center = top + (positions ? 60 : 51)
    p.text((positions ? '章节 ' : '解锁位置 ') + game.detail, x + 15, center, w - 125, 17, muted)
    p.icon(positions ? 'pin' : game.done ? 'check' : 'minus', x + w - 108, center - 10, 20, color)
    p.text(state, x + w - 82, center, 72, 17, color, true)
  })
}

function badges (p, list, y) {
  for (const [i, item] of list.entries()) {
    const x = 32 + (i % 2) * 482
    const top = y + Math.floor(i / 2) * 129
    const color = item.done ? mint : muted
    p.rect(x, top, 466, 115, '#1b2f47', 17)
    p.image(item.image, x + 15, top + 17, 81, 81, 13)
    p.icon(item.done ? 'check' : 'minus', x + 112, top + 21, 22, color)
    p.text(item.name, x + 144, top + 32, 305, 21, color, true, 'left', 16)
    const lines = wrapLines(item.desc || (item.done ? '已解锁' : '未解锁'), 333, 17, 2)
    lines.forEach((line, j) => p.text(line, x + 114, top + 66 + j * 24, 335, 17, muted, false, 'left', 15))
  }
  return y + Math.ceil(list.length / 2) * 129 - 14
}

export function saveSheet ({ owner, counters, positions, branches, achievements, limit }) {
  const collected = branches.filter(i => i.done).length
  const done = achievements.filter(i => i.done)
  const locked = achievements.filter(i => !i.done)
  const summary = '支线收集 ' + collected + ' / ' + branches.length +
    (achievements.length ? '　·　成就解锁 ' + done.length + ' / ' + achievements.length : '')
  const p = gamePage('split-fiction', '双影奇境存档', summary, 1012, owner, '#b399ff')
  let y = 150
  if (counters.length) {
    const w = 948 / counters.length
    p.rect(32, y, 948, 111, { from: '#223f60', to: '#452e50' }, 20)
    counters.forEach(([name, value], i) => {
      const x = 32 + i * w
      if (i) p.rect(x, y + 25, 1, 61, '#62738c')
      p.text(name, x, y + 31, w, 18, muted, false, 'center')
      p.text(Number(value).toLocaleString('en-US'), x, y + 73, w, 34, [white, blue, pink][i], true, 'center')
    })
    y += 130
  }
  y = chapters(p, positions.slice(0, limit), y, true)
  y = section(p, y, '支线收集', collected + ' / ' + branches.length, 'pin')
  const step = 956 / branches.length
  branches.forEach((item, i) => p.rect(32 + step * i, y, step - 8, 8, item.done ? mint : '#33475f', 4))
  y = chapters(p, branches.slice(0, limit), y + 26, false)
  for (const [items, title, color] of [[done, '已完成成就', mint], [locked, '未完成成就', muted]]) {
    if (!items.length) continue
    y = section(p, y, title, items.length + ' / ' + achievements.length, 'crown', color)
    y = badges(p, items.slice(0, limit), y)
  }
  const hidden = [positions, branches, done, locked].reduce((n, list) => n + Math.max(0, list.length - limit), 0)
  return gameFooter(p, y, hidden ? '按展示上限隐藏 ' + hidden + ' 项' : '双影奇境　·　Steam 云存档')
}
