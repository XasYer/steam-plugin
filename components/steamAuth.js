import { AsyncLocalStorage } from 'node:async_hooks'
import { createScope, lookup } from './services/registry.js'

const requests = new AsyncLocalStorage()

// 只传递可取消信号，让多步操作中较晚发起的请求也能感知退出和解绑。
export function withSteamSession (signal, run) {
  if (!signal) return run()
  signal.throwIfAborted()
  return requests.run(signal, run)
}

export function steamSessionSignal () {
  return requests.getStore()
}

// 兼容仍通过旧入口注册的登录扩展。两种入口共用同一个服务和卸载信号。
export function registerSteamAuth (service, signal) {
  createScope('steam-auth', signal).provide('steam-auth', service)
}

export function getSteamAuth () {
  return lookup('steam-auth')
}

export const unavailable = '此功能需要安装并启用 Steam 登录 DLC（steam-auth）'

// 订阅权限只检查本地记录。退订、帮助、账号列表等操作不发起任何会话刷新请求。
export async function loginRequired (userId, steamId) {
  const provider = getSteamAuth()
  if (!provider) return unavailable
  if (!await provider.hasLogin(userId, steamId)) return '请先私聊机器人发送 #steam扫码登录'
}
