import * as play from './play.js'
import * as priceChange from './priceChange.js'
import * as familyInventory from './familyInventory.js'
import * as userInventory from './userInventory.js'
import * as userWishlist from './userWishlist.js'
import * as deals from './deals.js'
import * as report from './report.js'
import { Config } from '#components'

export function startTask () {
  play.startTimer()
  familyInventory.startTimer()
  userInventory.startTimer()
  userWishlist.startTimer()
  priceChange.startTimer()
  deals.startTimer()
  report.startTimer()
}

export function stopTask () {
  play.stopTimer()
  familyInventory.stopTimer()
  userInventory.stopTimer()
  userWishlist.stopTimer()
  priceChange.stopTimer()
  deals.stopTimer()
  report.stopTimer()
}

export async function runNow () {
  const cfg = Config.push
  const tasks = [
    [play, cfg.enable || cfg.stateChange, '游玩和状态推送'],
    [familyInventory, cfg.familyInventotyAdd, '家庭库存推送'],
    [userInventory, cfg.userInventoryChange, '库存推送'],
    [userWishlist, cfg.userWishlistChange, '愿望单推送'],
    [priceChange, cfg.priceChange, '降价推送'],
    [deals, cfg.communityDealTime, '优惠推送'],
    [report, cfg.communityReportTime, '群报告推送']
  ]
  const result = []
  for (const [task, enabled, name] of tasks) {
    if (!enabled) continue
    result.push(await task.callback() ? name : `${name}（正在执行或执行失败）`)
  }
  return result.length ? '已主动触发' + result.join('、') + '~' : '当前没有开启的推送任务~'
}

export {
  play,
  familyInventory,
  userInventory,
  userWishlist,
  priceChange,
  deals,
  report
}
