import moment from 'moment'
import { api, db, utils } from '#models'
import { createTask } from './scheduler.js'
import { pushTimedGames } from './gameUpdates.js'

const redisKey = 'steam-plugin:user-wishlist-time:'

export const { startTimer, stopTimer, callback } = createTask('愿望单推送', cfg => cfg.userWishlistChange && cfg.userWishlistTime, check)

async function check () {
  const subscriptions = await db.push.getAll({ wishlist: true })
  await pushTimedGames(subscriptions, redisKey, 'wishlist', getItems, getGames)
}

async function getItems ({ steamId }) {
  const wishlist = await api.IWishlistService.GetWishlist(steamId)
  return wishlist.map(item => ({ appid: item.appid, time: item.date_added }))
}

async function getGames (items) {
  const info = await api.IStoreBrowseService.GetItems(items.map(item => item.appid), { include_assets: true })
  return items.map(({ appid, time }) => ({
    appid,
    time,
    name: info[appid]?.name || `AppID ${appid}`,
    image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', info[appid]?.assets?.header),
    desc: moment.unix(time).format('YYYY-MM-DD HH:mm:ss')
  }))
}
