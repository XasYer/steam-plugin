import { achievementLayout } from '../layout/achievement.js'
import { chartsLayout } from '../layout/charts.js'
import { discountsLayout } from '../layout/discounts.js'
import { displayLimit } from '../layout/grid.js'
import { groupLayout } from '../layout/group.js'
import { pushLayout } from '../layout/push.js'
import { recentLayout } from '../layout/recent.js'
import { storeLayout } from '../layout/store.js'
import { wishlistLayout } from '../layout/wishlist.js'
import { achievementSheet } from './achievement.js'
import { chartsSheet } from './charts.js'
import { discountsSheet } from './discounts.js'
import { galleryData, gallerySheet } from './gallery.js'
import { groupSheet } from './group.js'
import { helpSheet } from './help.js'
import { listSheet } from './list.js'
import { posterSheet } from './posters.js'
import { pushSheet } from './push.js'
import { recentSheet } from './recent.js'
import { settingsSheet } from './settings.js'
import { storeSheet } from './store.js'
import { wishlistSheet } from './wishlist.js'

async function prepareGames (games, steam, schinese) {
  const infos = schinese ? await steam.getGameSchineseInfo(games.map(g => g.appid)) : {}
  return games.map(game => {
    const info = infos[game.appid]
    const item = { ...game }
    if (info?.name) item.name = info.name
    if (!item.noImg && (!item.image || info?.name)) {
      item.image = steam.getHeaderImgUrlByAppid(item.appid, 'apps', info?.header)
    }
    return item
  })
}

async function prepareList ({ data, schinese }, { hiddenLength }, steam) {
  const limit = displayLimit(hiddenLength)
  const groups = data.map(item => {
    const games = item.games || []
    return { ...item, games: games.slice(0, limit), hidden: Math.max(0, games.length - limit) }
  })
  // 多个分区只查一次中文名，并且不请求被隐藏的游戏。
  const visible = await prepareGames(groups.flatMap(group => group.games), steam, schinese)
  let start = 0
  for (const group of groups) {
    group.games = visible.slice(start, start + group.games.length)
    start += group.games.length
  }
  return listSheet(groups)
}

async function prepareRecent (data, steam) {
  return { ...data, games: await prepareGames(data.games, steam, true) }
}

async function prepareGallery (data, steam) {
  const games = await prepareGames(data.games, steam, true)
  for (const game of games) game.fallback = steam.getHeaderImgUrlByAppid(game.appid)
  return galleryData({ ...data, games })
}

// 只给主题提供已通过权限和模块过滤的帮助条目，避免暴露合并文案中的其他指令。
function helpData ({ helpGroup }) {
  return { helpGroup: helpGroup.map(group => ({
    ...group, list: group.list.map(({ title, desc }) => ({ title, desc }))
  })) }
}

// target 是 DLC 主题名。panel 页面先生成可安全展示的手册，再按需补充主题字段。
// 其余页面先把数据和布局交给主题，只有走内置绘制时才调用 sheet。
export const pages = new Map([
  ['help/index', { target: 'help', panel: data => helpSheet(data.helpGroup), expose: helpData }],
  ['setting/index', { target: 'settings', panel: settingsSheet }],
  ['help/version-info', { target: 'version', panel: async data => (await import('./version.js')).versionSheet(data) }],
  ['inventory/image', { target: 'poster', panel: posterSheet, expose: data => data }],
  ['inventory/index', { target: 'list', panel: prepareList }],
  ['info/index', { target: 'status' }],
  ['inventory/gallery', { target: 'inventory', prepare: prepareGallery, sheet: gallerySheet }],
  ['inventory/recent', { target: 'recent', prepare: prepareRecent, layout: recentLayout, sheet: recentSheet }],
  ['inventory/wishlist', { target: 'wishlist', layout: wishlistLayout, sheet: wishlistSheet }],
  ['store/index', { target: 'store', layout: storeLayout, sheet: storeSheet }],
  ['discounts/index', { target: 'discounts', layout: discountsLayout, sheet: discountsSheet }],
  ['group/index', { target: 'group', layout: ({ page }, scale) => groupLayout(page, scale), sheet: groupSheet }],
  ['push/index', { target: 'push', layout: ({ card }, scale) => pushLayout(card, scale), sheet: pushSheet }],
  ['charts/index', {
    target: 'charts', sheet: chartsSheet,
    layout: (data, scale, config) => chartsLayout(data, scale, config.countryCode)
  }],
  ['achievement/index', {
    target: 'achievement', sheet: achievementSheet,
    layout: (data, scale, config) => achievementLayout(data, config.hiddenLength, scale)
  }]
])
