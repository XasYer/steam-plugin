const maxHeight = 15500
const maxPixels = 16000000

// 先把配置的百分比换成倍率，再按整张图片的高度和总像素数限制长图。
export function imageScale (width, height, renderScale) {
  const scale = Math.min(2, Math.max(0.5, Number(renderScale) / 100 || 1))
  return Math.min(scale, maxHeight / height, Math.sqrt(maxPixels / (width * height)))
}
