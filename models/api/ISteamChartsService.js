import { utils } from '#models'
import { Config } from '#components'

// 这两个接口接收 UTC 秒时间戳。未公布的月份也会返回 HTTP 200 和空 response。
export async function GetMonthTopAppReleases (rtimeMonth) {
  const res = await utils.request.get('ISteamChartsService/GetMonthTopAppReleases/v1', {
    params: { rtime_month: rtimeMonth }
  })
  return res.response.top_combined_app_and_dlc_releases || []
}

export async function GetYearTopAppReleases (rtimeYear) {
  const res = await utils.request.get('ISteamChartsService/GetYearTopAppReleases/v1', {
    params: { rtime_year: rtimeYear, include_dlc: true }
  })
  return res.response
}

/**
 * 获取steam当前热玩排行榜
 * @returns {Promise<{
 *   last_update: number,
 *   ranks: {
 *     rank: number,
 *     appid: number,
 *     concurrent_in_game: number,
 *     peak_in_game: number,
 *     item: {
 *       name: string,
 *       is_free: boolean,
 *       best_purchase_option?: {
 *         formatted_final_price: string,
 *         formatted_original_price: string,
 *         discount_pct?: number,
 *       }
 *     }
 *   }[]
 * }>}
 */
export async function GetGamesByConcurrentPlayers () {
  const input = {
    country_code: Config.other.countryCode,
    context: {
      language: 'schinese',
      country_code: Config.other.countryCode
    },
    data_request: {
      include_assets: true
    }
  }
  return utils.request.get('ISteamChartsService/GetGamesByConcurrentPlayers/v1', {
    params: {
      input_json: JSON.stringify(input)
    }
  }).then(res => res.response)
}

/**
 * 获取steam每日热玩排行榜
 * @returns {Promise<{
 *   rollup_date: number,
 *   ranks: {
 *     rank: number,
 *     appid: number,
 *     last_week_rank: number,
 *     peak_in_game: number,
 *     item: {
 *       name: string,
 *       is_free: boolean,
 *       best_purchase_option?: {
 *         formatted_final_price: string,
 *         formatted_original_price: string,
 *         discount_pct?: number,
 *       }
 *     }
 *   }[]
 * }>}
 */
export async function GetMostPlayedGames () {
  const input = {
    context: {
      language: 'schinese',
      country_code: Config.other.countryCode
    },
    data_request: {
      include_assets: true
    }
  }
  return utils.request.get('ISteamChartsService/GetMostPlayedGames/v1', {
    params: {
      input_json: JSON.stringify(input)
    }
  }).then(res => res.response)
}
