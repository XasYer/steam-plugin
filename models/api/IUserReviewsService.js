import { utils } from '#models'

/**
 * GetFriendsRecommendedApp
 * @returns {Promise<unknown>}
 */
export async function GetFriendsRecommendedApp () {
  return utils.request.get('IUserReviewsService/GetFriendsRecommendedApp/v1')
}

// https://partner.steamgames.com/doc/webapi/IUserReviewsService#GetAppReviews
// 公开查询无需发行商密钥，filter 0 按有用程度、1 按发布时间排序。
export async function GetAppReviews (appid, count = 20, recent = false) {
  const input = { appid: Number(appid), languages: ['schinese'], filter: recent ? 1 : 0, num_per_page: count }
  const result = await utils.request.get('IUserReviewsService/GetAppReviews/v1', {
    dedupe: true, params: { key: undefined, input_json: JSON.stringify(input) }
  })
  return result.response || {}
}
