import { join } from 'path'
import { Version } from '#components'
import { loadImage, createCanvas, drawImages, toImage, shortenText } from './canvas.js'

export async function render (data) {
  const bg = await loadImage(join(Version.pluginPath, 'resources', 'game', 'game.png'))
  const { ctx, canvas } = createCanvas(bg.width, bg.height * data.length)
  const avatars = []

  for (const [index, i] of data.entries()) {
    const y = index * bg.height
    ctx.drawImage(bg, 0, y, bg.width, bg.height)
    const source = i.avatar || i.image
    if (source) avatars.push({ source, x: 15, y: y + 20, width: 66, height: 66 })

    ctx.font = '19px MiSans'
    ctx.fillStyle = '#e3ffc2'
    const nickname = shortenText(ctx, i.isAvatar ? i.name : i.detail, 300)
    ctx.fillText(nickname, 100, y + 35)

    if (!i.isAvatar) {
      ctx.font = '17px MiSans'
      ctx.fillStyle = '#969696'
      ctx.fillText(i.type === 'end' ? '结束玩' : '正在玩', 100, y + 60)

      const name = shortenText(ctx, i.name, 357)
      ctx.font = '14px Bold'
      ctx.fillStyle = '#91c257'
      ctx.fillText(name, 100, y + 85)
    } else {
      ctx.font = '14px Bold'
      ctx.fillStyle = i.desc.includes('在线') ? '#beee11' : '#999999'
      ctx.fillText(i.desc, 100, y + 85)
    }
  }

  await drawImages(ctx, avatars)
  return toImage(canvas)
}
