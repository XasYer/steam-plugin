// Puppeteer 通过普通脚本加载，Node Canvas 直接导入。两端都只读取已解码的缩略图。
const pushPalette = (() => {
  function linear (channel) {
    const v = channel / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }

  // sRGB → 线性 RGB → OKLab → OKLCH，色相使用弧度。
  function oklch (rgb) {
    const [r, g, b] = rgb.map(linear)
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
    const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    return { lightness, chroma: Math.hypot(a, y), hue: Math.atan2(y, a) }
  }

  function hexChannel (v) {
    const encoded = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
    return Math.round(encoded * 255).toString(16).padStart(2, '0')
  }

  function color (lightness, chroma, hue) {
    // 超出 sRGB 时只降低彩度，保持亮度和色相，避免裁剪通道造成偏色。
    const x = Math.cos(hue)
    const y = Math.sin(hue)
    const rgb = c => {
      const a = c * x
      const b = c * y
      const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
      const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
      const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
      return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
      ]
    }
    const inGamut = values => values.every(v => v >= 0 && v <= 1)
    let values = rgb(chroma)
    if (!inGamut(values)) {
      let low = 0
      let high = chroma
      for (let i = 0; i < 9; i++) {
        const mid = (low + high) / 2
        if (inGamut(rgb(mid))) low = mid
        else high = mid
      }
      values = rgb(low)
    }
    return '#' + values.map(hexChannel).join('')
  }

  function colorBox (bins) {
    const low = [255, 255, 255]
    const high = [0, 0, 0]
    const sum = [0, 0, 0]
    let weight = 0
    for (const bin of bins) {
      weight += bin.weight
      for (let i = 0; i < 3; i++) {
        low[i] = Math.min(low[i], bin.rgb[i])
        high[i] = Math.max(high[i], bin.rgb[i])
        sum[i] += bin.rgb[i] * bin.weight
      }
    }
    const ranges = high.map((v, i) => v - low[i])
    const span = Math.max(...ranges)
    const channel = ranges.indexOf(span)
    return { bins, weight, channel, priority: span * Math.sqrt(weight), rgb: sum.map(v => v / weight) }
  }

  // 加权中位切分。先合并相近的像素，再沿色差最大的通道分出最多八个色块。
  function dominant (pixels, cover, size) {
    const histogram = new Map()
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3] / 255
      if (alpha < 0.25) continue
      const x = (i / 4) % size
      const weight = alpha * (cover && x < size / 3 ? 2 : 1)
      const key = ((pixels[i] >> 4) << 8) | ((pixels[i + 1] >> 4) << 4) | (pixels[i + 2] >> 4)
      if (!histogram.has(key)) histogram.set(key, { weight: 0, rgb: [0, 0, 0] })
      const bin = histogram.get(key)
      bin.weight += weight
      for (let c = 0; c < 3; c++) bin.rgb[c] += pixels[i + c] * weight
    }
    if (!histogram.size) return
    const bins = [...histogram.values()]
    for (const bin of bins) bin.rgb = bin.rgb.map(v => v / bin.weight)
    const boxes = [colorBox(bins)]
    while (boxes.length < 8) {
      boxes.sort((a, b) => b.priority - a.priority)
      if (!boxes[0].priority) break
      const { bins, channel, weight } = boxes.shift()
      bins.sort((a, b) => a.rgb[channel] - b.rgb[channel])
      let total = 0
      let cut = 0
      while (total < weight / 2 && cut < bins.length - 1) total += bins[cut++].weight
      boxes.push(colorBox(bins.slice(0, cut)), colorBox(bins.slice(cut)))
    }
    let best
    let score = -1
    for (const box of boxes) {
      const candidate = oklch(box.rgb)
      // 同时考虑面积和彩度。纯灰素材保留中性色，不强行放大接近零的色相噪声。
      const rank = box.weight ** 0.7 * (0.024 + Math.min(0.21, candidate.chroma))
      if (rank > score) {
        score = rank
        best = candidate
      }
    }
    return best
  }

  return function palette (image, cover, createCanvas, darkCard = false) {
    if (!image) return
    const size = 32
    const ctx = createCanvas(size, size).getContext('2d')
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(image, 0, 0, size, size)
    const main = dominant(ctx.getImageData(0, 0, size, size).data, cover, size)
    if (!main) return
    const { lightness, chroma, hue } = main
    const strength = chroma < 0.012 ? 0 : Math.min(1, chroma / 0.12)
    const shade = (l, c) => color(l, c * strength, hue)
    // 猫咪手册保留封面主色相，在浅色纸面上为深色正文留出对比度。
    if (darkCard === 'paper') {
      return {
        bg: shade(0.91 + lightness * 0.045, 0.055), edge: shade(0.84, 0.09),
        ink: shade(0.24, 0.04), muted: shade(0.405, 0.055), accent: shade(0.39, 0.13)
      }
    }
    if (!cover) {
      return {
        bg: shade(0.955, 0.035), edge: shade(0.89, 0.075),
        ink: shade(0.25, 0.065), muted: shade(0.425, 0.06)
      }
    }
    if (lightness >= 0.76 && !darkCard) {
      return {
        bg: shade(0.82 + (lightness - 0.76) * 0.55, 0.19),
        glow: shade(0.98, 0.055) + '52',
        ink: shade(0.205, 0.045), muted: shade(0.325, 0.063),
        accent: shade(0.355, 0.14)
      }
    }
    return {
      bg: shade(0.22 + lightness * 0.17, 0.105),
      glow: shade(0.69, 0.17) + '41',
      ink: shade(0.985, 0.012), muted: shade(0.90, 0.042),
      accent: shade(0.91, 0.12)
    }
  }
})()

if (typeof module !== 'undefined') module.exports = pushPalette
