import { Version } from '#components'
import { Sheet, mix } from './sheet.js'

const day = {
  bg: '#eff5fb', top: '#def7ff', ink: '#142d49', sub: '#385a76', muted: '#5f748c', line: '#dce7f0',
  panel: '#ffffff', tint: '#f3f8fd', quiet: '#7d93aa', off: '#ecf1f7', keys: ['#087458', '#1b64b6', '#a35e03', '#b63c6e']
}
const night = {
  bg: '#0e182b', top: '#1d3556', ink: '#f4f8ff', sub: '#c3d5f1', muted: '#bbcee7', line: '#314762',
  panel: '#192b45', tint: '#1d3453', quiet: '#7890ae', off: '#253a55', keys: ['#73edc1', '#8ac9ff', '#ffd38a', '#ffabc8']
}

// 资料、菜单和管理页共用群友主题，按服务器本地时间切换昼夜。
export function panelPage (name, title, width, hour = new Date().getHours()) {
  const dark = hour < 6 || hour >= 18
  const t = dark ? night : day
  const p = new Sheet(name, width, t.bg)
  p.rect(0, 0, width, 320, { from: t.top, to: t.bg, vertical: true })
  p.image(Version.pluginPath + '/resources/group/' + (dark ? 'night' : 'day') + '.png', width - 720, 0, 720, 185, 0, { pixel: true, alignY: 0 })
  p.icon('steam', 36, 39, 50, t.ink, t.top)
  p.text(title, 103, 64, width - 505, 44, t.ink, true)
  return { p, t }
}

export function panelHeading (p, t, y, icon, color, label, detail) {
  p.rect(32, y + 15, 40, 40, mix(t.panel, color, 0.15), 12)
  p.icon(icon, 40, y + 23, 24, color)
  p.text(label, 86, y + 35, p.width * 0.48 - 86, 26, t.ink, true)
  p.text(detail, p.width * 0.48, y + 35, p.width * 0.52 - 34, 18, t.sub, false, 'right')
  return y + 70
}

export function panelFooter (p, t, y, note) {
  p.rect(32, y + 20, p.width - 64, 1, t.line)
  p.text('steam-plugin', 33, y + 52, 156, 16, t.muted, true)
  p.text(note, 200, y + 52, p.width - 232, 16, t.muted, false, 'right')
  return p.finish(y + 85)
}
