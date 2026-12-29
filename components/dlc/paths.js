import { statSync } from 'node:fs'
import { join } from 'node:path'

export const idPattern = /^[a-z0-9][a-z0-9_-]*$/
const templateName = /^[\w-]+(?:\/[\w-]+)*$/

// 主题可以先于目标 DLC 安装。这里只校验名称，不读取其他 DLC 的文件。
export function isDlcTarget (target) {
  const [prefix, id, ...parts] = target.split('/')
  return prefix === 'dlc' && !!id && idPattern.test(id) && templateName.test(parts.join('/'))
}

export function templateFiles (root, name) {
  if (typeof name !== 'string' || !templateName.test(name)) throw new Error('无效的 DLC 模板路径')
  const file = ext => {
    const path = join(root, name + ext)
    return statSync(path, { throwIfNoEntry: false })?.isFile() ? path : undefined
  }
  const html = file('.html')
  const canvas = file('.canvas.js')
  if (!html && !canvas) throw new Error('未找到 DLC 模板 ' + name)
  return { html, canvas }
}
