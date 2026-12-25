import { utils } from '#models'
import { Config } from '#components'

const communityDefaultURL = 'https://steamcommunity.com/'

export function getBaseURL () {
  return utils.request.getBaseURL(communityDefaultURL, 'communityProxy')
}

function communityOptions (extra = {}) {
  return {
    baseURL: getBaseURL(),
    defaultBaseURL: communityDefaultURL,
    proxyField: 'communityProxy',
    ...extra
  }
}

/**
 * 获取迷你信息
 * @param {number} friendCode
 * @param {boolean} json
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
 *     rich_presence: string
 *   },
 *   profile_background?: {
 *     'video/webm': string,
 *     'video/mp4': string,
 *   },
 *   avatar_frame?: string,
 * }|string>}
 */
export async function miniprofile (friendCode, json = false) {
  return utils.request.get(`miniprofile/${friendCode}${json ? '/json' : ''}`, communityOptions({
    params: {
      t: Date.now()
    }
  }))
}

/**
 * 商店 JSON 评测接口不可用时，读取公开社区差评页的纯文本
 * @param {string|number} appid
 * @returns {Promise<Array<{ review: string }>>}
 */
export async function getNegativeReviews (appid) {
  const page = await utils.request.get(`app/${appid}/negativereviews/`, communityOptions({
    params: { browsefilter: 'toprated' },
    responseType: 'text'
  }))
  if (typeof page !== 'string') return []
  const cards = page.matchAll(/<div class="apphub_CardTextContent">\s*<div class="date_posted">[\s\S]*?<\/div>([\s\S]*?)<\/div>/g)
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
  return [...cards].map(card => ({
    review: card[1]
      .replace(/<br\s*\/?\s*>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (entity, code) => {
        if (!code.startsWith('#')) return entities[code] || entity
        const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
        return Number.isInteger(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity
      })
      .trim()
  })).filter(item => item.review)
}
