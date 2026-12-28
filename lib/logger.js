import { Config, Version } from '#components'
import chalk from 'chalk'
import { redact } from '../components/redact.js'
import { format } from 'node:util'

const logger = await (async () => {
  switch (Version.BotName) {
    case 'Karin':
      return (await import('node-karin')).logger
    default:
      return global.logger
  }
})()

const getRandomHexColor = () => {
  const randomColor = Math.floor(Math.random() * 16777215).toString(16)
  return `#${randomColor.padStart(6, '0')}`
}

function safeLog (logs) {
  // 不展开 Axios 错误对象，里面可能包含请求头、Cookie 和请求参数。
  const message = format(...logs.map(item => item instanceof Error ? item.stack || item.message : item))
  let steam
  try { steam = Config.steam } catch { /* 初始化过程中配置可能尚未就绪 */ }
  return redact(message, steam)
}

export default {
  ...logger,
  log: (level, ...logs) => logger[level](chalk.hex(getRandomHexColor())(`[${Version.pluginName}]`, safeLog(logs))),
  info: (...logs) => logger[Config.other.log ? 'info' : 'debug'](chalk.hex(getRandomHexColor())(`[${Version.pluginName}]`, safeLog(logs))),
  error: (...logs) => logger.error(`[${Version.pluginName}]`, safeLog(logs)),
  debug: (...logs) => logger.debug(`[${Version.pluginName}]`, safeLog(logs)),
  warn: (...logs) => logger.warn(`[${Version.pluginName}]`, safeLog(logs))
}
