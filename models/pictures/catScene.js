import { fileURLToPath } from 'node:url'

const scenes = new URL('../../resources/push/scenes/', import.meta.url)
const local = name => fileURLToPath(new URL(name, scenes)).replaceAll('\\', '/')

// 场景和猫咪叠在同一画框内，共用 360 × 153 的坐标，左右裁切时仍能对齐。
export function catScene (p, scene, awake, x, y, w, h) {
  p.image(local(scene), x, y, w, h, 13, {
    sticker: local(awake ? 'wave.svg' : 'nap.svg')
  })
}
