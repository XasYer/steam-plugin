import moment from 'moment'
import { Config } from '#components'
import { db, group, report, utils } from '#models'
import { logger } from '#lib'
import { createTask } from './scheduler.js'

export const { startTimer, stopTimer, callback } = createTask('群报告推送', cfg => cfg.communityReportTime, check)

async function sendReport (subscription, message) {
  if (!message || message === Config.tips.makeImageFailedTips) return false
  if (!group.checkPushAllowed(subscription.botId, subscription.groupId)) return false
  if (utils.bot.isGroupMuted(subscription.botId, subscription.groupId)) return false
  if (!await utils.bot.isBotOnline(subscription.botId, subscription.groupId)) return false
  if (!await db.subscription.isCurrent(subscription)) return false
  const result = await utils.bot.sendGroupMsg(subscription.botId, subscription.groupId, message)
  return result !== false && result != null
}

async function check () {
  if (!Config.steam.apiKey.length) return
  const now = moment()
  const subscriptions = await db.subscription.list({ kind: 'report' })
  for (const subscription of subscriptions) {
    if (!group.checkPushAllowed(subscription.botId, subscription.groupId)) continue
    try {
      const capture = await report.captureGroup(subscription.botId, subscription.groupId)
      const state = { ...subscription.state }
      const periods = [
        { days: 7, due: now.isoWeekday() === 7, key: 'week', id: now.format('GGGG-[W]WW') },
        { days: 30, due: now.date() === now.daysInMonth(), key: 'month', id: now.format('YYYY-MM') }
      ]
      for (const period of periods) {
        if (!period.due || state[period.key] === period.id) continue
        if (utils.bot.isGroupMuted(subscription.botId, subscription.groupId)) continue
        const message = await report.buildGroupReport(subscription.botId, subscription.groupId, period.days, capture)
        if (await sendReport(subscription, message)) {
          state[period.key] = period.id
          await db.subscription.setState(subscription, state)
        }
      }
    } catch (error) {
      logger.error(`群 ${subscription.groupId} 报告采集失败`, error.status || error.code || error.message)
    }
  }
  await db.report.pruneReports(now.clone().subtract(40, 'days').format('YYYY-MM-DD'))
}
