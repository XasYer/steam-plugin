import moment from 'moment'
import { api, utils } from '#models'
import { displayLimit } from './layout/grid.js'

async function list (steamId, limit, country) {
  try {
    const rows = await api.IWishlistService.GetWishlistSortedFiltered(steamId, limit, country)
    if (Array.isArray(rows) && rows.every(row => row?.appid)) return rows
  } catch { /* 新接口不可用时沿用原来的两步查询 */ }
  return api.IWishlistService.GetWishlist(steamId)
}

export async function wishlistPage (steamId, { countryCode, hiddenLength }) {
  const limit = displayLimit(hiddenLength)
  const rows = await list(steamId, limit, countryCode)
  // 排序和截断必须先于详情补查，不能把返回的第一页详情按位置配给其他游戏。
  const visible = [...rows].sort((a, b) => b.date_added - a.date_added).slice(0, limit)
  const missing = []
  const details = new Map()
  for (const { appid, store_item: item } of visible) {
    if (item?.name && item.item_type === 0 && item.success === 1 && Number(item.id) === Number(appid)) {
      details.set(appid, item)
    }
    if (!details.get(appid)?.assets?.header) missing.push(appid)
  }
  const extra = missing.length
    ? await api.IStoreBrowseService.GetItems(missing, { include_assets: true }, countryCode).catch(() => ({}))
    : {}
  const games = visible.map(({ appid, date_added: added }) => {
    const item = { ...details.get(appid), ...extra[appid] }
    return {
      appid,
      name: item.name || 'AppID ' + appid,
      image: utils.steam.getHeaderImgUrlByAppid(appid, 'apps', item.assets?.header),
      date: added ? moment.unix(added).format('YYYY.MM.DD') + ' 加入' : '',
      free: item.is_free,
      upcoming: item.is_coming_soon,
      option: item.best_purchase_option
    }
  })
  return { games, count: rows.length }
}
