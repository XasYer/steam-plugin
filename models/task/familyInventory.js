import _ from 'lodash'
import moment from 'moment'
import { api, db, utils } from '#models'
import { logger } from '#lib'
import { createTask } from './scheduler.js'
import { pushTimedGames } from './gameUpdates.js'

const redisKey = 'steam-plugin:family-inventory-time:'

export const { startTimer, stopTimer, callback } = createTask('家庭库存推送', cfg => cfg.familyInventotyAdd && cfg.familyInventotyTime, check)

async function check () {
  const subscriptions = await db.familyInventoryPush.getAll()
  await pushTimedGames(subscriptions, redisKey, 'family', getItems, getGames)
}

async function getItems ({ userId, steamId }) {
  const token = await utils.steam.getAccessToken(userId, steamId)
  if (!token.success) return
  const family = await api.IFamilyGroupsService.GetFamilyGroupForUser(token.accessToken, steamId)
  if (!family?.family_groupid) return
  const inventory = await api.IFamilyGroupsService.GetSharedLibraryApps(token.accessToken, family.family_groupid, steamId)
  return inventory?.apps?.map(app => ({
    appid: app.appid,
    name: app.name,
    time: app.rt_time_acquired,
    owner: app.owner_steamids?.at(-1)
  }))
}

async function getGames (items) {
  const owners = _.uniq(items.map(item => item.owner).filter(Boolean))
  const names = new Map()
  if (owners.length) {
    try {
      const profiles = await api.IPlayerService.GetPlayerLinkDetails(owners)
      for (const { public_data: info } of profiles) names.set(info.steamid, info.persona_name)
    } catch (error) {
      logger.warn('获取家庭成员昵称失败', error.message)
    }
  }
  return items.map(({ appid, name, time, owner }) => ({
    appid,
    name,
    time,
    image: utils.steam.getHeaderImgUrlByAppid(appid),
    detail: moment.unix(time).format('YYYY-MM-DD HH:mm:ss'),
    desc: `来自 ${names.get(owner) || owner || '未知'}`
  }))
}
