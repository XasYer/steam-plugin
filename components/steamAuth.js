import { AsyncLocalStorage } from 'node:async_hooks'

// 登录能力由可选 DLC 在启用期间提供。主插件不加载登录库，也不持有账号凭据。
let provider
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

export function registerSteamAuth (service, signal) {
  signal.throwIfAborted()
  if (provider) throw new Error('已有 Steam 登录服务正在运行')
  provider = service
  signal.addEventListener('abort', () => {
    if (provider === service) provider = undefined
  }, { once: true })
}

export function getSteamAuth () {
  return provider
}

export const unavailable = '此功能需要安装并启用 Steam 登录 DLC（steam-auth）'

// 订阅权限只检查本地记录。退订、帮助、账号列表等操作不发起任何会话刷新请求。
export async function loginRequired (userId, steamId) {
  if (!provider) return unavailable
  if (!await provider.hasLogin(userId, steamId)) return '请先私聊机器人发送 #steam扫码登录'
}
