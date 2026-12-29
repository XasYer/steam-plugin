import { Version } from '#components'
import { types } from '../subscriptions.js'
import { Sheet, mix } from './sheet.js'

const day = {
  bg: '#eff5fb', top: '#def7ff', ink: '#142d49', sub: '#385a76', muted: '#5f748c', line: '#dce7f0',
  panel: '#ffffff', tint: '#f3f8fd', quiet: '#7d93aa', off: '#ecf1f7', keys: ['#087458', '#1b64b6', '#a35e03', '#b63c6e']
}
const night = {
  bg: '#0e182b', top: '#1d3556', ink: '#f4f8ff', sub: '#c3d5f1', muted: '#bbcee7', line: '#314762',
  panel: '#192b45', tint: '#1d3453', quiet: '#7890ae', off: '#253a55', keys: ['#73edc1', '#8ac9ff', '#ffd38a', '#ffabc8']
}

function accountPage (name, title, owner, summary, hour, symbol) {
  const dark = hour < 6 || hour >= 18
  const t = dark ? night : day
  const p = new Sheet(name, 920, t.bg)
  p.rect(0, 0, 920, 320, { from: t.top, to: t.bg, vertical: true })
  p.image(Version.pluginPath + '/resources/group/' + (dark ? 'night' : 'day') + '.png', 200, 0, 720, 185, 0, { pixel: true, alignY: 0 })
  p.icon('steam', 36, 39, 50, t.ink, t.top)
  p.text(title, 103, 64, 415, 44, t.ink, true)
  p.icon(symbol, 38, 119, 24, t.sub)
  const end = 73 + Math.min(156, Array.from(owner).length * 22 + 2)
  p.text(owner, 73, 131, end - 73, 22, t.ink, true)
  p.rect(end + 14, 128, 6, 6, t.sub, 3)
  p.text(summary, end + 36, 131, 440 - end, 22, t.sub, false, 'left', 17)
  return { p, t, dark }
}

function finish (p, t, y, note) {
  p.rect(32, y + 28, 856, 1, t.line)
  p.text('steam-plugin', 33, y + 60, 150, 16, t.muted, true)
  p.text(note, 200, y + 60, 687, 16, t.muted, false, 'right')
  return p.finish(y + 94)
}

function heading (p, t, y, title, count, symbol, detail = '') {
  p.icon(symbol, 35, y + 25, 28, t.muted)
  p.text(title, 75, y + 39, 212, 26, t.ink, true)
  const x = 87 + title.length * 26
  const w = Math.max(36, String(count).length * 13 + 18)
  p.rect(x, y + 23, w, 32, t.off, 16)
  p.text(count, x, y + 39, w, 19, t.sub, true, 'center')
  const end = x + w + 13
  const right = detail ? 868 - detail.length * 18 : 885
  p.rect(end, y + 39, right - end, 1, t.line)
  if (detail) p.text(detail, right + 10, y + 39, 875 - right, 18, t.muted, false, 'right')
  return y + 73
}

function avatar (p, t, source, x, y, size) {
  p.rect(x - 2, y - 2, size + 4, size + 4, mix(t.panel, t.muted, 0.28), size / 2 + 2)
  p.image(source, x, y, size, size, size / 2)
}

function badges (p, t, row, x, y, width, keys = types, large = false) {
  const gap = large ? 10 : 7
  const h = large ? 42 : 35
  const extra = !large && keys.some(i => i.key === 'wishlist') ? 21 : 0
  const step = (width + gap - extra) / keys.length
  for (const type of keys) {
    const active = row[type.key]
    const w = step - gap + (type.key === 'wishlist' ? extra : 0)
    const color = active ? t.keys[types.indexOf(type)] : t.muted
    const left = x + (w - (large ? 32 : 25) - type.label.length * (large ? 20 : 17)) / 2
    p.rect(x, y, w, h, active ? mix(t.panel, color, 0.15) : t.off, 10)
    p.icon(active ? type.icon : 'minus', left, y + (large ? 9 : 7.5), large ? 24 : 20, color)
    p.text(type.label, left + (large ? 32 : 25), y + h / 2, x + w - left - (large ? 32 : 25), large ? 20 : 17, color, !!active)
    x += w + gap
  }
}

function totals (p, t, counts) {
  p.rect(32, 185, 856, 106, t.panel, 22)
  types.forEach(({ label, icon }, i) => {
    const key = t.keys[i]
    const x = 32 + 214 * i
    if (i) p.rect(x, 211, 1, 54, t.line)
    p.rect(x + 21, 213, 49, 49, mix(t.panel, key, 0.15), 15)
    p.icon(icon, x + 31, 223, 29, key)
    p.text(label, x + 81, 238, 70, 22, t.sub, true)
    const start = x + 88 + label.length * 22
    p.text(counts[i], start, 238, x + 195 - start, 34, t.ink, true, 'right', 15)
  })
}

function inlineAccount (p, t, row, x, y, w) {
  avatar(p, t, row.avatar, x, y, 57)
  const left = x + 73
  const nameWidth = Math.min(146, Array.from(row.qq).length * 23 + 3)
  p.text(row.qq, left, y + 13, nameWidth, 23, t.ink, true)
  if (row.steam !== row.qq) p.text(row.steam, left + nameWidth + 9, y + 14, w - 82 - nameWidth, 20, t.sub)
  p.text(row.steamId, left, y + 46, w - 73, 18, t.muted)
}

function cards (p, t, rows, y, family) {
  const step = family ? 96 : 157
  const height = Math.ceil(rows.length / 2) * step - (family ? 0 : 14)
  if (family) p.rect(32, y, 856, height, t.panel, 20)
  rows.forEach((row, i) => {
    const single = i === rows.length - 1 && i % 2 === 0
    const x = 32 + i % 2 * 435
    const top = y + Math.floor(i / 2) * step
    const width = single ? 856 : 421
    if (family) {
      if (i % 2) p.rect(x - 7, top + 20, 1, 56, t.line)
      if (i >= 2) p.rect(x + 18, top, width - 36, 1, t.line)
    } else {
      p.rect(x, top, width, 143, t.panel, 20)
      badges(p, t, row, x + 18, top + 90, width - 36)
    }
    inlineAccount(p, t, row, x + 19, top + 19, width - 38)
  })
  return y + height
}

function memberTable (p, t, rows, y) {
  const groups = new Map()
  for (const row of rows) {
    const id = row.userId == '0' ? 'steam:' + row.steamId : String(row.userId)
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(row)
  }
  const height = 65 + rows.length * 84
  p.rect(32, y, 856, height, t.panel, 21)
  p.rect(32, y, 856, 65, t.tint, 21)
  p.rect(32, y + 36, 856, 29, t.tint)
  p.text('群友', 54, y + 32, 184, 19, t.sub, true)
  p.text('Steam 账号', 253, y + 32, 240, 19, t.sub, true)
  types.forEach(({ label, icon }, i) => {
    const x = 546.5 + i * 93 - (27 + label.length * 19) / 2
    p.icon(icon, x, y + 22, 21, t.keys[i])
    p.text(label, x + 27, y + 32, 64, 19, t.keys[i], true)
  })
  y += 65
  for (const users of groups.values()) {
    const cy = y + users.length * 42
    p.rect(48, y, 824, 1, t.line)
    avatar(p, t, users[0].avatar, 54, cy - 27, 55)
    p.text(users[0].qq, 122, cy - (users.length > 1 ? 13 : 0), 118, 23, t.ink, true, 'left', 18)
    if (users.length > 1) p.text(users.length + ' 个账号', 122, cy + 16, 118, 18, t.muted)
    for (const [j, row] of users.entries()) {
      if (j) p.rect(253, y, 619, 1, t.line)
      p.text(row.steam, 253, y + 27, 232, 22, t.ink, true)
      p.text(row.steamId, 253, y + 57, 232, 18, t.muted)
      types.forEach(({ key }, i) => {
        const x = 546.5 + i * 93
        if (row[key]) p.rect(x - 24, y + 23, 48, 37, mix(t.panel, t.keys[i], 0.17), 12)
        p.icon(row[key] ? 'tick' : 'minus', x - 13, y + 29, 26, row[key] ? t.keys[i] : t.quiet)
      })
      y += 84
    }
  }
  return y
}

export function subscriptionsSheet (data, hour = new Date().getHours()) {
  const { group, members, accounts, counts, personal, family, total, familyTotal } = data
  const { p, t } = accountPage('subscriptions', '本群推送列表', group, members + ' 名群友 · ' + accounts + ' 个账号', hour, 'group')
  let y = 185
  if (personal.length) {
    totals(p, t, counts)
    const table = personal.length > 6
    y = heading(p, t, 291, '个人推送', total, 'group', table ? '✓ 已开启　− 未开启' : '彩色为已开启，灰色为未开启')
    y = table ? memberTable(p, t, personal, y) : cards(p, t, personal, y, false)
  }
  if (family.length) {
    y = heading(p, t, y, '家庭库存推送', familyTotal, 'home')
    y = cards(p, t, family, y, true)
  }
  const hidden = total + familyTotal - personal.length - family.length
  return finish(p, t, y, hidden ? '按展示上限隐藏 ' + hidden + ' 条订阅' : '按 Steam 账号统计 · 家庭库存单独列出')
}
