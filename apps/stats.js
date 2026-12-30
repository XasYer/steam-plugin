import { hook } from '../components/services/registry.js'
import { apiStats } from '../models/apiStats.js'
import { apiSheet } from '../models/pictures/api.js'
import { db, utils } from '#models'
import { Render, App, Config } from '#components'
import { displayLimit } from '../models/layout/grid.js'
import { groupStats } from '../models/groupStats.js'

const appInfo = {
  id: 'stats',
  name: '统计数据'
}

const rule = {
  stats: {
    reg: App.getReg('群统计'),
    cfg: {
      group: true,
      tips: true
    },
    fnc: async e => {
      const g = utils.bot.checkGroup(e.group_id)
      if (!g.success) {
        return g.message
      }
      const limit = Math.min(Math.max(1, Math.trunc(Config.other.statsCount) || 10), displayLimit(Config.other.hiddenLength))
      const stats = await db.stats.getAllByGroupId(e.group_id, limit)
      const page = await groupStats(e, stats)
      if (!page) return '本群还没有统计哦~'
      return await Render.render('group/index', { page })
    }
  },
  apiStats: {
    reg: App.getReg('api(调用)?统计'),
    fnc: async e => {
      const stats = await apiStats(displayLimit(Config.other.hiddenLength))
      if (!stats) return '还没有api调用统计数据哦'
      return Render.render('common/sheet', { sheet: apiSheet(stats) })
    }
  },
  userStats: {
    reg: App.getReg('用户统计'),
    fnc: async e => {
      const [count, extra] = await Promise.all([db.user.count(), hook('stats.user')])
      const lines = ['绑定: ' + count]
      for (const { label, value } of extra) {
        if (typeof label === 'string' && label && Number.isSafeInteger(value)) lines.push(label + ': ' + value)
      }
      return lines.join('\n')
    }
  }
}

export const app = new App(appInfo, rule).create()
