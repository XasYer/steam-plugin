import { utils } from '#models'
import { listSheet } from '../pictures/list.js'
import { sheetLayout } from '../pictures/sheet.js'
import { render as draw } from './sheet.js'

// 保留 DLC 直接调用 canvas.inventory.render 的数据格式和参数。
export async function render (data, lineItemCount, signal) {
  const groups = data.map(group => ({
    ...group,
    games: group.games.map(game => game.noImg || game.image || !game.appid
      ? game
      : { ...game, image: utils.steam.getHeaderImgUrlByAppid(game.appid) })
  }))
  return draw(sheetLayout(listSheet(groups, lineItemCount), 100), signal)
}
