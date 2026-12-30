import { AsyncLocalStorage } from 'node:async_hooks'

// 只传递取消信号，不把事件、凭据或业务参数留在异步上下文里。
const requests = new AsyncLocalStorage()

export function requestSignal () {
  return requests.getStore()
}

export function withRequestSignal (signal, run) {
  const parent = requestSignal()
  const current = parent && signal && parent !== signal ? AbortSignal.any([parent, signal]) : parent || signal
  current?.throwIfAborted()
  return current === parent ? run(current) : requests.run(current, run, current)
}
