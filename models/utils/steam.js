import { lookup, service } from '../../components/services/registry.js'
import _ from 'lodash'
import moment from 'moment'
import { api, db } from '#models'
import { logger } from '#lib'

const steamIdOffset = 76561197960265728n
/**
 * 将好友码或steamID转换成steamID
 * @param {string} id 好友码或steamID
 * @returns {string} steamID
 */
export function getSteamId (id) {
  if (!/^\d{1,20}$/.test(String(id))) return false
  const value = BigInt(id)
  if (value <= 0n || value > 18446744073709551615n) return false
  return (value < steamIdOffset ? value + steamIdOffset : value).toString()
}

/**
 * 将steamID转换成好友码
 * @param {string} steamId
 * @returns {string}
 */
export function getFriendCode (steamId) {
  if (!steamId) {
    return false
  }
  steamId = BigInt(steamId)
  return (steamId - steamIdOffset).toString()
}

/**
 * 获取appid对应的header图片url
 * @param {string} appid
 * @param {string?} type
 * @param {boolean?} isSchinese
 * @returns {string}
 */
export const getHeaderImgUrlByAppid = service('utils.steam.getHeaderImgUrlByAppid', function getHeaderImgUrlByAppid (appid, type = 'apps', name = 'header.jpg') {
  if (!appid) return ''
  return `https://shared.akamai.steamstatic.com/store_item_assets/steam/${type}/${appid}/${name}`
  // return `https://steamcdn-a.akamaihd.net/steam/${type}/${appid}/${name}`
  // return `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/${type}/${appid}/${name}`
}, { sync: true })

/**
 * 获取静态资源url
 * - items/xxx
 * - apps/xxx
 * - replayxxx
 * @param {string} path
 * @returns {string}
 */
export function getStaticUrl (path) {
  if (!path) return ''
  if (['items', 'apps'].some(item => path.startsWith(item))) {
    // return `https://cdn.fastly.steamstatic.com/steamcommunity/public/images/${path}`
    return `https://steamcdn-a.akamaihd.net/steamcommunity/public/images/${path}`
  } else if (path.startsWith('replay')) {
    // return `https://shared.cloudflare.steamstatic.com/social_sharing/${path}`
    return `https://shared.akamai.steamstatic.com/social_sharing/${path}`
  } else if (path.startsWith('steam')) {
    // return `https://steamcdn-a.akamaihd.net/${path}`
    // return `https://shared.cloudflare.steamstatic.com/store_item_assets/${path}`
    return `https://shared.akamai.steamstatic.com/store_item_assets/${path}`
  } else {
    return `https://clan.fastly.steamstatic.com/images/${path}`
  }
}

/**
 * 将用户状态码转换为中文
 * @param {number} state
 * @returns {string}
 */
export function getPersonaState (state) {
  const stateMap = {
    0: '离线',
    1: '在线',
    3: '离开',
    4: '离开'
  }
  return stateMap[state] || '其他'
}

// 兼容已有 DLC 的 cfg.accessToken 和主动查询。只返回本次操作需要的会话信息。
export async function getAccessToken (userId, steamId, mode) {
  const session = lookup('credential.steam')
  if (!session) return { success: false, message: '此功能需要启用 Steam 登录扩展' }
  try {
    const result = await session(userId, steamId, mode)
    if (result?.success === false && typeof result.message === 'string') return { success: false, message: result.message }
    const value = mode === 'cookie' ? result?.cookie : result?.accessToken
    if (result?.success === true && result.steamId && typeof value === 'string' && value && !result.signal?.aborted) {
      return result
    }
  } catch {
    // 第三方提供者的原始错误可能携带凭据，不进入聊天或日志。
  }
  return { success: false, message: '暂时无法获取 Steam 登录凭据，请稍后重试' }
}

/**
 * 推送和群友查询共用公开资料，统一补上中文游戏名与封面。
 * @param {string|string[]} steamIds
 * @returns {Promise<Array<Awaited<ReturnType<typeof api.ISteamUser.GetPlayerSummaries>>[number] & {header?: string}>>}
 */
export async function getUserSummaries (steamIds) {
  if (_.isEmpty(steamIds)) return []
  const data = await api.ISteamUser.GetPlayerSummaries(steamIds)
  const players = data.filter(player => player?.steamid)
  const games = await getGameSchineseInfo(players.map(player => player.gameid))
  return players.map(player => {
    const game = games[player.gameid]
    return game ? { ...player, gameextrainfo: game.name || player.gameextrainfo, header: game.header } : player
  })
}

/**
 * 获取状态对应的颜色
 * @param {number} state
 * @returns {string}
 */
export function getStateColor (state) {
  switch (Number(state)) {
    case 1:
      return '#beee11'
    case 0:
      return '#999999'
    default:
      return '#8fbc8b'
  }
}

/**
 * 从数据库中获取游戏中文名
 * @param {string[]} appids
 * @returns {Promise<{[appid: string]: import('models/db/game').GameColumns}>}
 */
export const getGameSchineseInfo = service('utils.steam.getGameSchineseInfo', async function getGameSchineseInfo (appids) {
  appids = _.uniq(appids.filter(Boolean).map(String))
  if (!appids.length) {
    return {}
  }
  // 拿不到新数据时仍可使用已命中或过期的名称和封面。
  const appInfo = await db.game.get(appids).catch(error => {
    logger.warn('读取游戏缓存失败', error)
    return {}
  })
  const cutoff = Date.now() - 3 * 86400000
  const missing = appids.filter(id => !(Date.parse(appInfo[id]?.updatedAt) >= cutoff))
  if (!missing.length) return appInfo
  try {
    const info = await api.IStoreBrowseService.GetItems(missing, { include_assets: true })
    const rows = []
    for (const appid of missing) {
      const game = info[appid]
      if (!game?.name) continue
      const item = {
        appid,
        name: game.name,
        community: game.assets?.community_icon || appInfo[appid]?.community,
        header: game.assets?.header || appInfo[appid]?.header
      }
      rows.push(item)
      appInfo[appid] = item
    }
    if (rows.length) await db.game.add(rows)
  } catch (error) {
    logger.warn('更新游戏缓存失败，使用已有信息', error)
  }
  return appInfo
})

/**
 * 生成价格信息 用于制作图片
 * @param {Object} price IStoreBrowseService.GetItem().best_purchase_option 的格式 后续再兼容其他的
 * @param {boolean} isFree
 * @returns {{
 *   original: string,
 *   discount?: number,
 *   current?: string
 * }}
 */
export const generatePrice = service('utils.steam.generatePrice', function generatePrice (price, isFree = false) {
  return price?.discount_pct
    ? {
        original: price.formatted_original_price,
        discount: price.discount_pct,
        current: price.formatted_final_price
      }
    : {
        original: isFree ? '免费开玩' : price?.formatted_final_price || ''
      }
}, { sync: true })

/** 降价列表和定时推送共用商品信息，不修改接口返回的折扣数组。 */
export function getPriceItem (appid, info) {
  const option = info.best_purchase_option
  const price = generatePrice(option, info.is_free)
  const end = option?.active_discounts?.[0]?.discount_end_date
  return {
    appid,
    name: info.name,
    image: getHeaderImgUrlByAppid(appid, 'apps', info.assets?.header),
    price,
    desc: price.discount && end ? `结束时间: ${moment.unix(end).format('YYYY-MM-DD')}` : undefined
  }
}

/**
 * 数字对应的语言中文
 * @param {number} elanguage
 * @returns {string}
 */
export function getElanguageCN (elanguage) {
  return [
    '英语',
    '德语',
    '法语',
    '意大利语',
    '韩语',
    '西班牙语',
    '简体中文',
    '繁体中文',
    '俄语',
    '泰语',
    '日语',
    '葡萄牙语（巴西）',
    '波兰语',
    '丹麦语',
    '荷兰语',
    '芬兰语',
    '挪威语',
    '瑞典语',
    '匈牙利语',
    '捷克语',
    '罗马尼亚语',
    '土耳其语',
    '葡萄牙语（葡萄牙）',
    '保加利亚语',
    '希腊语',
    '不知道',
    '乌克兰语',
    '西班牙语（拉丁美洲）',
    '越南语',
    '不知道',
    '印尼语'
  ][elanguage] || '不知道'
}
