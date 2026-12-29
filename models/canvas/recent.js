import { recentSheet } from '../pictures/recent.js'
import { renderManual } from './sheet.js'

// 兼容 DLC 直接调用，内置浏览器和 Canvas 复用相同的排版。
export async function render (data, layout, signal) {
  return renderManual(recentSheet({ ...data, layout }), layout.scale, signal)
}
