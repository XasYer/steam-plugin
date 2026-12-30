import fs from 'fs'
import { fileURLToPath } from 'url'
import { join, dirname, basename } from 'path'

const __filename = fileURLToPath(import.meta.url)

const __dirname = dirname(__filename)

const BotPackage = JSON.parse(fs.readFileSync('package.json', 'utf8'))

const pluginPath = join(__dirname, '..').replace(/\\/g, '/')

const pluginName = basename(pluginPath)

const pluginPackage = JSON.parse(fs.readFileSync(join(pluginPath, 'package.json'), 'utf8'))

const pluginVersion = pluginPackage.version

/**
 * @type {'Miao-Yunzai'|'Trss-Yunzai'}
 */
const BotName = (() => {
  if (Array.isArray(global.Bot?.uin)) return 'Trss-Yunzai'
  if (/^miao-yunzai$/i.test(BotPackage.name) || typeof global.Bot?.pickGroup === 'function') return 'Miao-Yunzai'
  throw new Error('Steam 插件仅支持 Miao-Yunzai 和 TRSS-Yunzai')
})()

const BotVersion = BotPackage.version

const BotPath = join(pluginPath, '../..')

export default {
  BotName,
  BotPath,
  BotVersion,
  pluginName,
  pluginPath,
  pluginVersion
}
