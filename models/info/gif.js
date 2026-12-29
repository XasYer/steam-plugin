import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { Config } from '#components'

const execute = promisify(execFile)

// 每次请求独占目录，只落盘原素材，不写中间帧。
async function withTempDir (render) {
  const dir = await mkdtemp(join(tmpdir(), 'steam-status-'))
  try {
    return await render(dir)
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}

async function encodeGif (cwd, inputs, filters, frames) {
  const graph = [
    ...filters,
    '[card]split[frames][base]',
    '[base]palettegen[palette]',
    '[frames][palette]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle[out]'
  ].join(';')
  const { stdout } = await execute('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-filter_complex_threads', '2',
    ...inputs, '-filter_complex', graph, '-map', '[out]', '-frames:v', String(frames),
    '-an', '-loop', '0', '-f', 'gif', 'pipe:1'
  ], { cwd, windowsHide: true, timeout: 20000, maxBuffer: 16 * 1024 * 1024, encoding: 'buffer' })
  if (stdout.toString('ascii', 0, 3) !== 'GIF' || stdout.at(-1) !== 0x3b) {
    throw new Error('GIF 数据不完整')
  }
  return stdout
}

// 使用统一的时间轴，GIF、APNG 和 WebM 各自按原始时间戳循环。
export async function compose (positions, { layer, video, avatar, frame }) {
  const { width, height, background, avatar: a, frame: f } = positions
  const fps = Math.max(1, Math.min(50, Math.round(Number(Config.gif.frameRate) || 20)))
  const duration = Math.max(1, Number(Config.gif.videoLimit) || 3)
  const tracks = [
    { name: 'background.webm', buffer: video, ...background },
    { name: 'card.png', buffer: layer, x: 0, y: 0, width, height },
    { name: 'avatar', buffer: avatar, x: a.x, y: a.y, width: a.size, height: a.size },
    { name: 'frame', buffer: frame, x: f.x, y: f.y, width: f.size, height: f.size }
  ].filter(t => t.buffer)

  return withTempDir(async dir => {
    const inputs = []
    const filters = [`color=0x${background.color}:s=${width}x${height}:r=${fps}:d=${duration},format=rgb24[v0]`]
    for (const [i, t] of tracks.entries()) {
      await writeFile(join(dir, t.name), t.buffer)
      if (t.buffer === video || animated(t.buffer)) inputs.push('-stream_loop', '-1')
      inputs.push('-t', String(duration + 1 / fps), '-i', t.name)
      // 动态背景与 Canvas 静态预览使用同一套等比居中裁剪，避免拉伸。
      const size = t.width + ':' + t.height
      const fit = t.buffer === video ? ':force_original_aspect_ratio=increase,crop=' + size : ''
      filters.push(
        `[${i}:v]setpts=PTS-STARTPTS,scale=${size}${fit},format=rgba[src${i}]`,
        `[v${i}][src${i}]overlay=${t.x}:${t.y}:format=rgb[v${i + 1}]`
      )
    }
    const frames = Math.round(fps * duration)
    filters.push(`[v${tracks.length}]fps=${fps},trim=end_frame=${frames}[card]`)
    return encodeGif(dir, inputs, filters, frames)
  })
}

export function animated (buffer) {
  if (!buffer) return false
  return buffer.toString('ascii', 0, 3) === 'GIF' ||
    (buffer.toString('ascii', 1, 4) === 'PNG' && buffer.includes('acTL'))
}
