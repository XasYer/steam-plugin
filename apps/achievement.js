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

const rule = {
  achievements: {
    reg: App.getReg('(成就|统计)\\s*(\\d+|\\d+[-:\\s]\\d+)?'),
    cfg: { tips: true, steamId: true, appid: true },
    fnc: (e, options) => show(e.msg.includes('成就') ? 'personal' : 'stats', e, options)
  },
  achievementStats: {
    reg: App.getReg('成就统计\\s*(\\d*)'),
    cfg: { tips: true, appid: true },
    fnc: (e, options) => show('global', e, options)
  }
}

export const app = new App(appInfo, rule).create()
