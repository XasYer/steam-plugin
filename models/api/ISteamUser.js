import _ from 'lodash'
import { utils } from '#models'

/**
 * 获取用户相关信息
 * @param {string|string[]} steamIds
 * @returns {Promise<{
 *   steamid: string,
 *   communityvisibilitystate: number,
 *   profilestate: number,
 *   personaname: string,
 *   profileurl: string,
 *   avatar: string,
 *   avatarmedium: string,
 *   avatarfull: string,
 *   lastlogoff?: number,
 *   personastate: number,
 *   timecreated: string,
 *   gameid?: string,
 *   gameextrainfo?: string,
 * }[]>}
 */
export async function GetPlayerSummaries (steamIds) {
  !Array.isArray(steamIds) && (steamIds = [steamIds])
  // 一次只能获取100个用户信息，多 Key 时并发拉取各分片。
  const chunks = _.chunk(steamIds, 100)
  const batches = await utils.request.mapConcurrent(chunks, utils.request.getApiConcurrency(), async items => {
    const res = await utils.request.get('ISteamUser/GetPlayerSummaries/v2', {
      params: {
        steamIds: items.join(',')
      }
    })
    return res.response?.players || []
  })
  return batches.flat()
}

/**
 * 获取好友列表
 * @param {string} steamid
 * @returns {Promise<{
 *   steamid: string,
 *   relationship: string,
 *   friend_since: number
 * }[]>}
 */
export async function GetFriendList (steamid) {
  return await utils.request.get('ISteamUser/GetFriendList/v1', {
    params: {
      steamid
    }
  }).then(res => res.friendslist.friends)
}

/**
 * 获取群组列表
 * @param {string} steamid
 * @returns {Promise<{
 *   gid: string,
 * }[]>}
 */
export async function GetUserGroupList (steamid) {
  return await utils.request.get('ISteamUser/GetUserGroupList/v1', {
    params: {
      steamid
    }
  }).then(res => res.response?.groups || [])
}

/**
 * 获取用户封禁信息
 * @param {string|string[]} steamIds
 * @returns {Promise<{
 *   SteamId: string,
 *   CommunityBanned: boolean,
 *   VACBanned: boolean,
 *   NumberOfVACBans: number,
 *   DaysSinceLastBan: number,
 *   NumberOfGameBans: number,
 *   EconomyBan: string,
 * }[]>}
 */
export async function GetPlayerBans (steamIds) {
  !Array.isArray(steamIds) && (steamIds = [steamIds])
  const chunks = _.chunk(steamIds, 100)
  const batches = await utils.request.mapConcurrent(chunks, utils.request.getApiConcurrency(), async items => {
    const res = await utils.request.get('ISteamUser/GetPlayerBans/v1', {
      params: {
        steamIds: items.join(',')
      }
    })
    return res.players || []
  })
  return batches.flat()
}

/**
 * 将 Steam 个人主页自定义 URL（vanityurl）解析为 64 位 SteamID
 * @param {string} vanityurl
 * @returns {Promise<string|null>}
 */
export async function ResolveVanityURL (vanityurl) {
  const res = await utils.request.get('ISteamUser/ResolveVanityURL/v1', {
    params: {
      vanityurl: String(vanityurl).trim()
    }
  })
  return res.response?.success === 1 ? String(res.response.steamid) : null
}
