import { utils } from '#models'

export function getBaseURL () {
  return utils.request.getBaseURL('community')
}

/**
 * 获取 Steam 社区迷你资料
 * @param {string|number} friendCode 好友码
 * @param {boolean} [json=false] 为 true 时请求 /json，默认返回 HTML
 * @returns {Promise<{
 *   level: number,
 *   level_class: string,
 *   avatar_url: string,
 *   persona_name: string,
 *   favorite_badge?: {
 *     name: string,
 *     xp: string
 *     level: number
 *     description: string
 *     icon: string
 *   },
 *   in_game?: {
 *     name: string,
 *     is_non_steam: boolean,
 *     logo: string,
 *     rich_presence?: string
 *   },
 *   profile_background?: {
 *     'video/webm': string,
 *     'video/mp4': string,
 *   },
 *   avatar_frame?: string,
 * }|string>}
 */
export async function miniprofile (friendCode, json = false) {
  return utils.request.get(`miniprofile/${friendCode}${json ? '/json' : ''}`, {
    target: 'community',
    params: {
      t: Date.now()
    }
  })
}
