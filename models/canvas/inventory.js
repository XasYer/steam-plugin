import _ from 'lodash'
import { gridRows } from '../gridColumns.js'
import { utils } from '#models'
import { Version } from '#components'
import { drawImages, drawBackgroundColor, createCanvas, toImage, shortenText } from './canvas.js'

export async function render (data, lineItemCount, signal = AbortSignal.timeout(12000)) {
  // 每一项的宽高间距
  const gameWidth = 468
  const gameHeight = 93
  const spacing = 10

  // 总行数
  const lineTotal = _.sum(data.map(i => Math.ceil(i.games.length / lineItemCount)))
  // 额外高度
  const extraHeight = _.sumBy(data, i => i.desc.length * 30 + 50 + (i.steamName ? 26 : 0)) + 30

  // 创建画布
  // 宽度为 (每项的宽+间距)*列数 + 左间距
  const canvasWidth = (gameWidth + spacing) * lineItemCount + spacing
  // 高度为 (每项的高+间距)*行数 + 额外高度
  const canvasHeight = (gameHeight + spacing) * lineTotal + extraHeight

  // 计算居中坐标
  const centerX = canvasWidth / 2

  const { ctx, canvas } = createCanvas(canvasWidth, canvasHeight)

  // 设置背景颜色
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  // 设置字体和颜色
  ctx.font = '20px MiSans'
  ctx.fillStyle = '#000000'

  const images = []
  let startY = 0

  for (const g of data) {
    startY += 40
    // title
    ctx.save()
    ctx.font = 'bold 24px MiSans'
    ctx.textAlign = 'center'
    const room = canvasWidth - 32
    const owner = g.username ? shortenText(ctx, g.username, room - ctx.measureText(' ' + g.title).width) + ' ' : ''
    ctx.fillText(owner + g.title, centerX, startY)
    if (g.steamName) {
      startY += 26
      ctx.font = '19px MiSans'
      ctx.fillStyle = '#526578'
      ctx.fillText(shortenText(ctx, 'Steam · ' + g.steamName, room), centerX, startY)
    }
    ctx.restore()

    // desc
    if (g.desc.length) {
      for (const desc of g.desc) {
        startY += 30
        ctx.save()
        ctx.font = 'bold 20px MiSans'
        ctx.textAlign = 'center'
        ctx.fillText(desc, centerX, startY)
        ctx.restore()
      }
    }

    let y = startY + spacing
    let index = 1

    for (const items of gridRows(g.games, lineItemCount)) {
      // 每行居中，末行不满时仍按实际数量计算。
      const rowWidth = (gameWidth + spacing) * items.length - spacing
      let x = (canvasWidth - rowWidth) / 2

      // 绘制当前行的元素
      for (const i of items) {
        ctx.save()

        const nameY = y + 24
        const detailY = y + 52
        const descY = y + 79

        let currentX = x

        // 边框
        ctx.strokeStyle = '#ccc'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(currentX, y, gameWidth, gameHeight, 10)
        ctx.stroke()

        // 内边距10
        currentX += 10

        // 最大内容宽度 20内间距
        let maxContentWidth = gameWidth - 20

        // 只记录图片位置，先绘制不依赖网络的内容。
        if (!i.noImg) {
          const source = i.image || utils.steam.getHeaderImgUrlByAppid(i.appid)
          const imgWidth = i.isAvatar ? 72 : 156
          if (source) {
            images.push({ source, x: currentX, y: y + 10, width: imgWidth, height: 72, radius: 10 })
          }
          // 图片右边距5
          currentX += imgWidth + 5
          maxContentWidth -= (imgWidth + 5)
        }

        // 价格
        if (i.price) {
          const priceXOffset = 385 + x
          const maxPriceWidth = 70
          maxContentWidth -= maxPriceWidth
          ctx.font = '20px MiSans'
          if (i.price.discount) {
            // 打折的话原价格加删除线
            const originalWidth = ctx.measureText(i.price.original).width
            ctx.fillStyle = '#999'
            ctx.fillText(i.price.original, priceXOffset, nameY)
            // 删除线
            ctx.strokeStyle = '#999'
            // 删除线宽度
            ctx.lineWidth = 1
            ctx.beginPath()
            const lineOffset = -7
            ctx.moveTo(priceXOffset, nameY + lineOffset)
            ctx.lineTo(priceXOffset + originalWidth, nameY + lineOffset)
            ctx.stroke()

            // 折扣率的背景色
            drawBackgroundColor(ctx, '#beee11', priceXOffset, detailY, maxPriceWidth, 20, 10)

            // 折扣率
            ctx.fillStyle = '#333'
            ctx.fillText(`-${i.price.discount}%`, priceXOffset, detailY)
            ctx.font = 'blob 20px MiSans'
            ctx.fillText(i.price.current, priceXOffset, descY)
          } else {
            ctx.fillText(i.price.original, priceXOffset, nameY)
          }
        }

        // name
        ctx.font = 'bold 20px MiSans'
        ctx.fillText(shortenText(ctx, i.name, maxContentWidth), currentX, nameY)

        // detail
        ctx.font = '20px MiSans'
        const detail = shortenText(ctx, i.detail ? String(i.detail) : '', maxContentWidth)
        if (i.detailPercent) {
          ctx.fillStyle = '#999999'
          ctx.fillRect(currentX, detailY - 18, maxContentWidth * (i.detailPercent / 100), 20)
        }

        ctx.fillStyle = '#666'
        ctx.fillText(detail, currentX, detailY)

        // desc
        const desc = shortenText(ctx, i.desc || '', maxContentWidth)

        if (i.descBgColor) {
          drawBackgroundColor(ctx, i.descBgColor, currentX, descY, ctx.measureText(desc).width + 10, 20, 10)
          ctx.fillStyle = '#ffffff'
        } else {
          ctx.fillStyle = '#999'
        }

        ctx.fillText(desc, currentX, descY)

        // 序号
        ctx.font = '12px MiSans'
        const indexText = `No. ${index}`
        const indexWidth = ctx.measureText(indexText).width
        drawBackgroundColor(ctx, '#ffffff', x + 30, y + 10, indexWidth + 8, 11, 0)
        ctx.fillStyle = 'black'
        ctx.fillText(indexText, x + 30, y + 5)
        index++

        // appid
        if (i.appid) {
          ctx.textAlign = 'right'
          const appidText = `Appid: ${i.appid}`
          const appidWidth = ctx.measureText(appidText).width
          drawBackgroundColor(ctx, '#ffffff', x + gameWidth - 30 - appidWidth, y + 10, appidWidth + 8, 11, 0)
          ctx.fillStyle = 'black'
          ctx.fillText(appidText, x + gameWidth - 30, y + 5)
        }

        ctx.restore()

        // 更新 x 坐标
        x += gameWidth + spacing
      }

      // 更新 y 坐标
      y += gameHeight + spacing
    }
    startY = y - spacing
  }

  // 底部文字
  ctx.font = '20px MiSans'
  ctx.textAlign = 'center'
  ctx.fillText(`Created By ${Version.BotName} v${Version.BotVersion} & ${Version.pluginName} v${Version.pluginVersion}`, centerX, startY + 30)

  await drawImages(ctx, images, undefined, signal)
  return toImage(canvas)
}
