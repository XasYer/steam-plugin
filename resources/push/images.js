// 取色失败仍展示原图。浏览器直接加载远程素材，无需安装 Canvas 原生模块。
document.addEventListener('load', event => {
  const img = event.target
  if (img instanceof HTMLImageElement && img.parentElement?.classList.contains('face')) {
    img.parentElement.classList.add('loaded')
  }
  if (img instanceof HTMLImageElement && img.parentElement?.classList.contains('poster')) {
    img.parentElement.classList.add('loaded')
    img.parentElement.classList.toggle('portrait', img.naturalHeight > img.naturalWidth)
  }
  if (!img.dataset?.tone) return
  const card = img.closest('[data-palette],main')
  const tone = img.dataset.tone
  const cover = ['tile', 'cover', 'paper'].includes(tone)
  try {
    const colors = pushPalette(img, cover, (width, height) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      return canvas
    }, tone === 'paper' ? 'paper' : tone === 'tile')
    if (!colors) return
    for (const [key, value] of Object.entries(colors)) card.style.setProperty('--' + key, value)
  } catch (error) {
    // 跨域素材不允许读取像素时保留模板默认配色。
    if (error.name !== 'SecurityError') throw error
  }
}, true)

document.addEventListener('error', event => {
  const img = event.target
  if (!(img instanceof HTMLImageElement)) return
  if (img.dataset.fallback && img.dataset.fallback !== img.src) {
    img.src = img.dataset.fallback
    delete img.dataset.fallback
  } else if (img.hasAttribute('crossorigin')) {
    img.removeAttribute('crossorigin')
    img.removeAttribute('data-tone')
    img.src = img.src
  } else if (img.src.startsWith('https://shared.akamai.steamstatic.com/')) {
    img.src = img.src.replace('shared.akamai.steamstatic.com', 'shared.fastly.steamstatic.com')
  } else {
    img.remove()
  }
}, true)

document.addEventListener('DOMContentLoaded', () => {
  // 图片过慢时保留 Steam 图标，避免一张图卡住整群的推送。
  setTimeout(() => {
    for (const img of [...document.images]) {
      if (img.complete) continue
      img.removeAttribute('src')
      img.remove()
    }
  }, 12000)
})

window.addEventListener('load', () => {
  // 先统一测量，避免长列表中每次调整字号都触发重新布局。
  const updates = []
  for (const title of document.querySelectorAll('h1, .prices b, .prices del, [data-fit]')) {
    // 小数列宽四舍五入后可能看似刚好放下，浏览器实际仍会截掉最后一位金额。
    if (title.clientWidth && title.scrollWidth >= title.clientWidth) {
      const size = parseFloat(getComputedStyle(title).fontSize)
      const fit = size * (title.clientWidth - 2) / title.scrollWidth
      // 数值尽量完整显示，名称可通过 data-fit 指定最小字号，再交给省略号处理。
      const min = title.tagName === 'H1' ? 29 : Number(title.dataset.fit) || 0
      updates.push([title, Math.max(min, fit)])
    }
  }
  for (const [title, size] of updates) title.style.fontSize = size + 'px'
})
