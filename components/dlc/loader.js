import * as modules from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Version } from '#components'
import { idPattern } from './paths.js'

export { idPattern }
const root = pathToFileURL(join(Version.pluginPath, 'dlc') + '/').href
let resolver

// 在支持同步模块钩子的 Node 上，将入口的版本标记传给同目录的相对导入。
// 主插件、外部依赖和其他 DLC 沿用原有缓存。
export function importDlcFile (path, revision) {
  const url = pathToFileURL(path)
  if (revision) {
    url.searchParams.set('steam_dlc', revision)
    resolver ??= modules.registerHooks?.({
      resolve (specifier, context, next) {
        const result = next(specifier, context)
        const parent = context.parentURL
        if (!parent?.startsWith(root) || !specifier.startsWith('.') || !result.url.startsWith(root)) return result
        const token = new URL(parent).searchParams.get('steam_dlc')
        const folder = parent.slice(0, parent.indexOf('/', root.length) + 1)
        if (!token || !result.url.startsWith(folder) || result.url.includes('/node_modules/')) return result
        const target = new URL(result.url)
        target.searchParams.set('steam_dlc', token)
        return { ...result, url: target.href }
      }
    })
  }
  return import(url.href)
}

export async function withTimeout (fn, ms, label) {
  let timer
  try {
    return await Promise.race([
      new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(label + ' 超时 ' + ms + 'ms')), ms)
      }),
      Promise.resolve().then(fn)
    ])
  } finally {
    clearTimeout(timer)
  }
}

function parts (version) {
  if (typeof version !== 'string' || !/^\d+(\.\d+){0,2}$/.test(version)) throw new Error('无效的版本号 ' + version)
  return version.split('.').map(Number)
}

export function checkVersion (name, version, minimum) {
  const current = parts(version)
  const required = parts(minimum)
  for (let i = 0; i < 3; i++) {
    const delta = (current[i] || 0) - (required[i] || 0)
    if (delta > 0) return
    if (delta < 0) throw new Error(name + ' 至少需要 ' + minimum + '，当前 ' + version)
  }
}

export function metadata (dlc) {
  const { version = '0.0.0', author = '', description = dlc.dsc || '', repository = '',
    minPluginVersion = '0.0.0', dependencies = {}, timeout = 10000 } = dlc
  parts(version)
  checkVersion(Version.pluginName, Version.pluginVersion, minPluginVersion)
  if (![author, description, repository].every(v => typeof v === 'string')) throw new Error('扩展信息必须为字符串')
  if (!Number.isInteger(timeout) || timeout < 1 || timeout > 120000) throw new Error('timeout 应为 1～120000 毫秒')
  if (!dependencies || typeof dependencies !== 'object') throw new Error('dependencies 必须为数组或对象')
  const requires = new Map(Array.isArray(dependencies) ? dependencies.map(id => [id, '0.0.0']) : Object.entries(dependencies))
  for (const [id, min] of requires) {
    if (typeof id !== 'string' || !idPattern.test(id)) throw new Error('无效的依赖名称 ' + id)
    parts(min)
  }
  return { version, author, description, repository, minPluginVersion, requires, timeout }
}
