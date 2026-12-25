import axios from 'axios'
import { logger, segment } from '#lib'
import { Config, Version } from '#components'
import { utils } from '#models'
import { canvasPKG, loadImage } from './canvas.js'
import { drawCard } from './profile.js'
import { animated, compose } from '../info/gif.js'

function drawBackground (layer, image, rect) {
  const ctx = layer.getContext('2d')
  ctx.save()
  ctx.globalCompositeOperation = 'destination-over'
  const scale = Math.max(rect.width / image.width, rect.height / image.height)
  const w = rect.width / scale
  const h = rect.height / scale
  ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, rect.x, rect.y, rect.width, rect.height)
  ctx.fillStyle = '#' + rect.color
  ctx.fillRect(0, 0, layer.width, layer.height)
  ctx.restore()
}

async function download (url) {
  if (!url) return null
  if (Buffer.isBuffer(url)) return url
  try {
    const { data } = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 12000,
      maxContentLength: 16 * 1024 * 1024,
      ...utils.request.getProxyAgents()
    })
    return data
  } catch (err) {
    logger.debug('[Steam 状态] 素材获取失败', err.code)
    return null
  }
}

function image (buffer) {
  return segment.image(Version.BotName === 'Karin' ? `base64://${buffer.toString('base64')}` : buffer)
}

export async function render (data) {
  if (!canvasPKG) return Config.tips.makeImageFailedTips
  const [cover, background, video, avatar, frame] = await Promise.all([
    data.gameId && loadImage(utils.steam.getHeaderImgUrlByAppid(data.gameId)),
    download(data.background),
    data.toGif && download(data.backgroundWebm),
    download(data.avatar),
    download(data.frame)
  ])
  const bg = background && await loadImage(background)
  const { layer, positions } = drawCard(data, cover, bg, !!video)
  // 动态背景由 FFmpeg 叠加，静态背景直接绘入名片。
  if (bg && !video) drawBackground(layer, bg, positions.background)

  if (data.toGif && (video || animated(avatar) || animated(frame))) {
    try {
      const gif = await compose(positions, { layer: await layer.encode('png'), video, avatar, frame })
      return image(gif)
    } catch (err) {
      logger.warn(`[Steam 状态] GIF 生成失败，回退静态图 (${err.code || err.message})`)
    }
  }

  // 只有视频且没有静态预览时，需要补绘默认背景。所有素材复用本次下载结果。
  const still = video && !bg ? drawCard(data, cover).layer : layer
  if (video && bg) drawBackground(still, bg, positions.background)
  const [photo, border] = await Promise.all([avatar && loadImage(avatar), frame && loadImage(frame)])
  const head = photo || (data.staticAvatar !== data.avatar && data.staticAvatar && await loadImage(data.staticAvatar))
  const ctx = still.getContext('2d')
  const a = positions.avatar
  const f = positions.frame
  if (head) ctx.drawImage(head, a.x, a.y, a.size, a.size)
  if (border) ctx.drawImage(border, f.x, f.y, f.size, f.size)
  return image(await still.encode('jpeg', 92))
}
