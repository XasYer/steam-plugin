import { App, Render } from '#components'
import { achievementReport } from '../models/achievement.js'

const appInfo = {
  id: 'achievement',
  name: '成就统计'
}

async function show (kind, e, options) {
  const report = await achievementReport(kind, e, options)
  return typeof report === 'string' ? report : Render.render('achievement/index', report)
}

function playerRule (name, kind) {
  return {
    reg: App.getReg(name + '\\s*(\\d+|\\d+[-:\\s]\\d+)?'),
    cfg: { tips: true, steamId: true, appid: true, apiKey: kind === 'stats' },
    fnc: (e, options) => show(kind, e, options)
  }
}

const rule = {
  achievements: playerRule('成就', 'personal'),
  stats: playerRule('统计', 'stats'),
  achievementStats: {
    reg: App.getReg('成就统计\\s*(\\d*)'),
    cfg: { tips: true, appid: true, apiKey: false },
    fnc: (e, options) => show('global', e, options)
  }
}

export const app = new App(appInfo, rule).create()
