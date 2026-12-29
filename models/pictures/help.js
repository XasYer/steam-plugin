import { Version } from '#components'
import { Sheet, wrapLines } from './sheet.js'
import { paths } from './icons.js'

const day = { paper: '#fff9e8', panel: '#fffdf6', ink: '#302e30', sub: '#675e54', line: '#dfd5bf' }
const night = { paper: '#25232b', panel: '#302d34', ink: '#fff5d7', sub: '#d5cbbc', line: '#544b4d' }
const tabs = ['#b5e6c9', '#b4d6fc', '#ddc8fa', '#ffb6a5', '#ffe082', '#b1e5e9']
const dark = '#282437'
const width = 1120
const gutter = 28
const gap = 20
const top = 218

// 同一行的内置指令共用 summary。权限筛掉其中一项时，逐条使用剩余指令的原说明。
// DLC 沿用注册时的完整标题（包括自定义前缀及参数）。
function entries (list) {
  const rows = []
  for (let i = 0; i < list.length;) {
    const item = list[i]
    const summary = item.summary
    if (summary?.count > 0 && list[i + summary.count - 1]?.summary === summary) {
      rows.push(summary)
      i += summary.count
    } else {
      rows.push(summary ? { title: item.title.replace(/^#steam(?=.)/, ''), desc: item.desc } : item)
      i++
    }
  }
  return rows
}

function chapter (group, index, w) {
  const rows = group.list.map(item => {
    const title = wrapLines(item.title, w - 42, 20, 3)
    const desc = wrapLines(item.desc || '', w - 42, 18, 4)
    const height = 20 + title.length * 28 + desc.length * 25
    return { title, desc, height }
  })
  const height = rows.reduce((h, row) => h + row.height, 76)
  return { title: group.group, icon: group.icon, color: tabs[index % tabs.length], rows, height }
}

// 按实际行高分栏，尽量保留分组顺序。普通群友、已登录账号和额外的 DLC 可以共用版式。
function columns (groups) {
  const w = groups.length > 1 ? (width - gutter * 2 - gap) / 2 : width - gutter * 2
  const chapters = groups.map((group, i) => chapter(group, i, w))
  const target = chapters.reduce((h, c) => h + c.height + gap, 0) / 2
  const left = { x: gutter, height: 0, chapters: [] }
  const right = { x: gutter + w + gap, height: 0, chapters: [] }
  for (const c of chapters) {
    const h = c.height + gap
    const column = !left.height || left.height + h <= target + 80 || left.height < right.height ? left : right
    column.chapters.push(c)
    column.height += h
  }
  return { w, columns: [left, right], height: Math.max(left.height, right.height) }
}

function drawChapter (p, t, c, number, x, y, w, extra) {
  const h = c.height + c.rows.length * extra
  p.rect(x + 3, y + 3, w, h, t.ink, 15)
  p.rect(x, y, w, h, t.ink, 15)
  p.rect(x + 2, y + 2, w - 4, h - 4, t.panel, 13)
  p.rect(x + 2, y + 2, w - 4, 56, c.color, 13)
  p.rect(x + 2, y + 33, w - 4, 25, c.color)
  p.rect(x, y + 58, w, 2, dark)
  p.text(String(number).padStart(2, '0'), x + 12, y + 30, 47, 22, dark, true, 'center')
  p.rect(x + 59, y + 17, 2, 26, dark)
  p.text(c.title, x + 76, y + 30, w - 146, 25, dark, true, 'left', 18)
  p.icon(Object.hasOwn(paths, c.icon) ? c.icon : 'box', x + w - 53, y + 14, 32, dark)
  let cursor = y + 68
  for (const [i, row] of c.rows.entries()) {
    if (i) p.rect(x + 20, cursor, w - 40, 1.5, t.line)
    const first = cursor + 24 + extra / 2
    row.title.forEach((line, j) => p.text(line, x + 21, first + j * 28, w - 42, 22, t.ink, true, 'left', 17))
    row.desc.forEach((line, j) => p.text(line, x + 21, first + row.title.length * 28 + j * 25, w - 42, 19, t.sub, false, 'left', 16))
    cursor += row.height + extra
  }
  return y + h + gap
}

function header (p, commands) {
  p.rect(0, 0, 480, 194, { from: '#ffdb76', to: '#ffd064' })
  p.image(Version.pluginPath + '/resources/help/cat.svg', 480, 0, 640, 194)
  p.rect(0, 194, width, 3, dark)
  p.icon('steam', 41, 56, 53, dark, '#ffda72')
  p.text('Steam 指令手册', 111, 82, 526, 53, dark, true)
  const example = commands.find(item => item.title === '#steam库存')
  const hint = !commands.length ? '暂无可用指令' : commands.some(item => item.summary) ? '内置指令前加 #steam' : '按下方完整指令发送'
  p.text(hint, 42, 145, 284, 22, dark, true)
  if (example) {
    p.rect(310, 135, 2, 21, '#956d3f')
    p.text('例  ' + example.title, 333, 145, 302, 22, dark, true)
  }
}

export function helpSheet (groups, hour = new Date().getHours()) {
  const t = hour < 6 || hour >= 18 ? night : day
  const p = new Sheet('help', width, t.paper)
  const visible = groups.filter(group => group.list.length)
  const commands = visible.flatMap(group => group.list)
  header(p, commands)
  const sections = visible.map(group => ({ ...group, list: entries(group.list) }))
  const layout = columns(sections)
  let number = 0
  for (const column of layout.columns) {
    if (!column.height) continue
    const n = column.chapters.reduce((n, c) => n + c.rows.length, 0)
    const extra = Math.min(18, (layout.height - column.height) / n)
    let y = top
    for (const c of column.chapters) {
      y = drawChapter(p, t, c, ++number, column.x, y, layout.w, extra)
    }
  }
  const bottom = top + layout.height
  p.rect(gutter, bottom + 6, 168, 36, t.ink, 6)
  p.text('steam-plugin', gutter, bottom + 24, 168, 20, t.paper, true, 'center')
  const note = sections.some(group => group.list.some(item => item.title.includes('|'))) ? '　·　括号内任选其一' : ''
  p.text(commands.length + ' 条指令' + note, 240, bottom + 24, width - 240 - gutter, 19, t.ink, true, 'right')
  return p.finish(bottom + 65)
}
