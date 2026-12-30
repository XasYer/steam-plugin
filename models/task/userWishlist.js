import { service } from '../../components/services/registry.js'
import moment from 'moment'
import { api, db, utils } from '#models'
import { logger } from '#lib'
import { createTask } from './scheduler.js'
import { pushTimedGames } from './gameUpdates.js'

const progressKey = 'steam-plugin:user-wishlist-time:'

export const { startTimer, stopTimer, callback } = createTask('愿望单推送', cfg => cfg.userWishlistChange && cfg.userWishlistTime, service('push.userWishlist', check))

async function check () {
  const subscriptions = await db.push.getAll({ wishlist: true })
  await pushTimedGames(subscriptions, progressKey, 'wishlist', getItems, getGames)
}

async function getItems ({ steamId }) {
  const wishlist = await api.IWishlistService.GetWishlist(steamId)
  return wishlist.map(item => ({ appid: item.appid, time: item.date_added }))
}

async function getGames (items) {
  const info = await api.IStoreBrowseService.GetItems(items.map(item => item.appid), { include_assets: true }).catch(error => {
    logger.warn('获取愿望单游戏详情失败，回退显示 AppID', error.status || error.code || error.message)
    return {}
  })
  return items.map(({ appid, time }) => ({
    appid,
    time,
    name: info[appid]?.name || `AppID ${appid}`,
    image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', info[appid]?.assets?.header),
    desc: moment.unix(time).format('YYYY-MM-DD HH:mm:ss')
  }))
}
