import _ from 'lodash'
import { utils } from '#models'

/**
 * 获取用户相关信息
 * @param {string} accessToken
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
export async function GetUserSummaries (accessToken, steamIds) {
  !Array.isArray(steamIds) && (steamIds = [steamIds])
  const chunks = _.chunk(steamIds, 100)
  const batches = await utils.request.mapConcurrent(chunks, utils.request.getApiConcurrency(), async items => {
    const res = await utils.request.get('ISteamUserOAuth/GetUserSummaries/v2', {
      params: {
        access_token: accessToken,
        steamIds: items.join(',')
      }
    })
    return res.players || []
  })
  return batches.flat()
}
