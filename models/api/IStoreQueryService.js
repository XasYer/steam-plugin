import { utils } from '#models'
import { Config } from '#components'

/**
 * 查询热销排行
 * @returns {Promise<{
 *   appid: number,
 *   name: string,
 *   is_free: boolean,
 *   best_purchase_option?: {
 *     formatted_final_price: string,
 *     formatted_original_price: string,
 *     discount_pct?: number,
 *   }
 * }[]>}
 */
export async function Query () {
  const input = {
    query_name: 'SteamCharts Live Top Sellers',
    context: {
      language: 'schinese',
      country_code: Config.other.countryCode
    },
    query: {
      start: 0,
      count: 100,
      sort: 10,
      filters: {
        type_filters: {
          include_apps: true
        }
      }
    },
    data_request: {
      include_assets: true
    },
    overrideCountryCode: Config.other.countryCode
  }
  return utils.request.get('IStoreQueryService/Query/v1', {
    params: {
      input_json: JSON.stringify(input)
    }
  }).then(res => res.response.store_items || [])
}

// 搜索建议能随结果返回商店详情，避免再次按 AppID 批量查询。
export async function SearchSuggestions (keyword, limit, countryCode = Config.other.countryCode) {
  const input = {
    search_term: keyword,
    max_results: limit,
    context: { language: 'schinese', country_code: countryCode },
    filters: { type_filters: { include_apps: true } },
    data_request: { include_assets: true, include_reviews: true, include_release: true, include_tag_count: 3 }
  }
  const res = await utils.request.get('IStoreQueryService/SearchSuggestions/v1', {
    dedupe: true, params: { key: undefined, input_json: JSON.stringify(input) }
  })
  return res.response
}
