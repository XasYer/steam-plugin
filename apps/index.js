import fs from 'node:fs'
import { logger } from '#lib'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Version } from '#components'
import { help } from '#models'
import { registerCommands } from '../components/services/registry.js'
import { loadDlc } from '../components/dlc/index.js'

const startTime = Date.now()

const path = join(Version.pluginPath, 'apps')

const apps = {}
const startup = new Map()

fs.readdirSync(path).forEach(file => {
  if (file.endsWith('.js') && file !== 'index.js') {
    apps[file.replace('.js', '')] = import(pathToFileURL(join(path, file)).href)
  }
})

await Promise.all(Object.keys(apps).map(async id => {
  try {
    const startTime = Date.now()
    const exp = await apps[id]
    if (exp.enable && exp.disable) {
      startup.set(id, exp.enable)
      // 宿主重新导入入口时可能复用已缓存的应用模块。
      exp.app.prototype.init = async function () {
        await exp.enable()
        this.addCleanup?.(() => exp.disable(), exp.enable)
      }
    }
    apps[id] = exp.app
    logger.debug(`加载js: apps/${id}.js成功 耗时: ${Date.now() - startTime}ms`)
  } catch (error) {
    delete apps[id]
    logger.log('error', `加载js: apps/${id}.js错误\n`, error)
  }
}))

registerCommands(Object.values(apps).flatMap(app => app?.definition?.apps || []))
help.bindApps(apps)
await loadDlc(apps)

// 让第一轮定时检查也使用 DLC 提供的缓存、接口和推送增强。
for (const [id, enable] of startup) {
  try {
    await enable()
  } catch (error) {
    logger.error('启动应用失败', id, error)
  }
}

export { apps }

logger.log('info', '-----------------')
logger.log('info', `${Version.pluginName} v${Version.pluginVersion} 加载成功~ 耗时: ${Date.now() - startTime}ms`)
logger.log('info', '-------^_^-------')
