import { App } from '#components'
import { db, group, report } from '#models'

const appInfo = {
  id: 'report',
  name: '群聊报告'
}

const rule = {
  groupReport: {
    reg: App.getReg('群(周|月)报'),
    cfg: {
      group: true,
      tips: true
    },
    fnc: async e => {
      const days = rule.groupReport.reg.exec(e.msg)[1] === '周' ? 7 : 30
      return group.runSingleFlight(`report:${e.group_id}:${days}`, () => report.buildGroupReport(e.self_id, e.group_id, days))
    }
  },
  reportSubscription: {
    reg: App.getReg('(开启|关闭)群报告推送'),
    cfg: {
      group: true
    },
    fnc: async e => {
      if (!group.canManage(e)) return '需要群管理员或机器人主人才能操作哦~'
      if (rule.reportSubscription.reg.exec(e.msg)[1] === '关闭') {
        await db.subscription.unsubscribe(e.group_id, 'report')
        return '已关闭群周报和月报推送~'
      }
      if (!group.checkPushAllowed(e.self_id, e.group_id)) return '本群或 Bot 未开启推送权限~'
      const capture = await report.captureGroup(e.self_id, e.group_id)
      await db.subscription.subscribe(e.group_id, e.self_id, 'report')
      return `已开启群周报和月报推送~ 已建立 ${capture.readable.length} 名群友的库存基线，每天自动采集一次`
    }
  }
}

export const app = new App(appInfo, rule).create()
