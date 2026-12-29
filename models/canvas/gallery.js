import { Config } from '#components'
import { gallerySheet, galleryData } from '../pictures/gallery.js'
import { sheetLayout } from '../pictures/sheet.js'
import { render as draw } from './sheet.js'
import { hasCanvas } from './canvas.js'

// 保留直接调用 Canvas 的入口，和 Render 共用相同的布局。
export async function render (data, columns, signal) {
  if (!hasCanvas) return Config.tips.makeImageFailedTips
  return draw(sheetLayout(gallerySheet(galleryData(data, columns)), Config.other.renderScale), signal)
}
