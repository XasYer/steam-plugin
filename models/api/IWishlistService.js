import { utils } from '#models'
import { Config } from '#components'

/**
 * 添加到愿望单
 * @param {string} accessToken
 * @param {string} appid
 * @returns {Promise<undefined>}
 */
export async function AddToWishlist (accessToken, appid) {
  return utils.request.post('IWishlistService/AddToWishlist/v1', {
    params: {
      access_token: accessToken,
      appid
    }
  }).then(res => res.response)
}

/**
 * 只读取愿望单条目，供定时推送对比。
 * @param {string} steamid
 * @returns {Promise<{
 *   appid: number,
 *   priority: number,
 *   date_added: number
 * }[]>}
 */
export async function GetWishlist (steamid) {
  return utils.request.get('IWishlistService/GetWishlist/v1', {
    params: {
      steamid
    }
  }).then(res => res.response.items || [])
}

// page_size 只限制附带商店详情的条目数。排序 4 对应最近加入优先。
export async function GetWishlistSortedFiltered (steamid, pageSize, countryCode = Config.other.countryCode) {
  const input = {
    steamid,
    context: { language: 'schinese', country_code: countryCode },
    data_request: { include_assets: true },
    filters: {},
    sort_order: 4,
    start_index: 0,
    page_size: pageSize
  }
  const res = await utils.request.get('IWishlistService/GetWishlistSortedFiltered/v1', {
    params: { key: undefined, input_json: JSON.stringify(input) }
  })
  return res.response && (res.response.items ?? [])
}

/**
 * 获取用户的愿望单数量
 * @param {string} steamid
 * @returns {Promise<number>}
 */
export async function GetWishlistItemCount (steamid) {
  return utils.request.get('IWishlistService/GetWishlistItemCount/v1', {
    params: {
      steamid
    }
  }).then(res => res.response.count)
}

/**
 * 移除愿望单
 * @param {string} accessToken
 * @param {string} appid
 * @returns {Promise<number>} 愿望单数量
 */
export async function RemoveFromWishlist (accessToken, appid) {
  return utils.request.post('IWishlistService/RemoveFromWishlist/v1', {
    params: {
      access_token: accessToken,
      appid
    }
  }).then(res => res.response.wishlist_count)
}
