import * as dbSource from './db/index.js'
import * as apiSource from './api/index.js'
import * as bindSource from './bind/index.js'
import * as taskSource from './task/index.js'
import * as helpSource from './help/index.js'
import * as infoSource from './info/index.js'
import * as utilsSource from './utils/index.js'
import * as canvasSource from './canvas/index.js'
import * as settingSource from './setting/index.js'
import { isAsyncFunction } from 'node:util/types'
import { privateRequest } from './utils/webApi.js'
import { service } from '../components/services/registry.js'

// 保留原模块层次和参数。底层 SQL、登录凭据和设置解析不向通用拦截器开放。
export const db = service('db', dbSource, {
  async: true,
  locked: name => /^db\.(?:[^.]+$|kv\.)/.test(name)
})
export const api = service('api', apiSource, {
  sync: name => name.endsWith('.getBaseURL'),
  locked: (_, fn) => /\b(?:accessToken|refreshToken|cookie)\b/i.test(fn.toString().split('\n', 1)[0])
})
export const bind = service('bind', bindSource)
export const task = service('task', taskSource, {
  // 防止增强阻止宿主卸载时取消定时器。检查逻辑统一开放在 push.*。
  locked: name => /(?:startTask|stopTask|refreshTask|startTimer|stopTimer)$/.test(name)
})
export const help = service('help', helpSource, { sync: true, locked: name => name === 'help.bindApps' })
export const info = service('info', infoSource, { sync: name => name === 'info.gif.animated' })
export const canvas = service('canvas', canvasSource)
export const setting = service('setting', settingSource, { locked: true })

const requests = new Set(['utils.request.get', 'utils.request.post', 'utils.request.default'])
const protectedUtils = new Set(['utils.steam.getAccessToken', 'utils.request.getProxyAgents', 'utils.request.parseProxyList'])
export const utils = service('utils', utilsSource, {
  async: name => requests.has(name) || name === 'utils.request.singleFlight',
  sync: (name, fn) => !isAsyncFunction(fn) && !requests.has(name) && name !== 'utils.request.singleFlight',
  locked: name => protectedUtils.has(name),
  skip: (name, args) => requests.has(name) && privateRequest(...args)
})
