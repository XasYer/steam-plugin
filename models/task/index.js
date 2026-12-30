import * as play from './play.js'
import * as priceChange from './priceChange.js'
import { hook } from '../../components/services/registry.js'
import * as userInventory from './userInventory.js'
import * as userWishlist from './userWishlist.js'
import { Config } from '#components'

const timers = [play, userInventory, userWishlist, priceChange]
let active = false

export function startTask () {
  if (active) return
  active = true
  refreshTask()
}

export function refreshTask () {
  if (active) timers.forEach(task => task.startTimer())
}

export function stopTask () {
  active = false
  timers.forEach(task => task.stopTimer())
}

export async function runNow () {
  const cfg = Config.push
  const tasks = [
    [play, cfg.enable || cfg.stateChange, '游玩和状态推送'],
    [userInventory, cfg.userInventoryChange, '库存推送'],
    [userWishlist, cfg.userWishlistChange, '愿望单推送'],
    [priceChange, cfg.priceChange, '降价推送']
  ]
  const result = []
  for (const [task, enabled, name] of tasks) {
    if (!enabled) continue
    result.push(await task.callback() ? name : `${name}（正在执行或执行失败）`)
  }
  for (const { name, success } of await hook('push.run')) {
    if (typeof name === 'string' && name) result.push(success === true ? name : name + '（正在执行或执行失败）')
  }
  return result.length ? '已主动触发' + result.join('、') + '~' : '当前没有开启的推送任务~'
}

export {
  play,
  userInventory,
  userWishlist,
  priceChange
}
