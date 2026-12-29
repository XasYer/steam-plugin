import axios from 'axios'
import moment from 'moment'
import { Config } from '#components'
import { logger } from '#lib'
import { apiKeys, coolKey, countRequest, getApiConcurrency, releaseKey, reserveKey } from './keyPool.js'
import { createPool, singleFlight } from './pool.js'
import { baseURLs, coolNode, getProxyAgents, proxies } from './proxy.js'
import { checkWebApiResult, needsWebApiKey, SteamResultError, webApiOptions } from './webApi.js'
import { steamSessionSignal } from '../../components/steamAuth.js'

export { getApiConcurrency }
export { mapConcurrent, singleFlight } from './pool.js'
export { getProxyAgents, parseProxyList } from './proxy.js'

const origins = {
  api: 'https://api.steampowered.com',
  store: 'https://store.steampowered.com',
  community: 'https://steamcommunity.com/'
}
const schedule = createPool(getApiConcurrency)

function personalRequest (url, { params, data, headers }) {
  const hasToken = value => value instanceof URLSearchParams
    ? value.has('access_token') || value.has('refresh_token')
    : value?.access_token != null || value?.refresh_token != null
  return hasToken(params) || hasToken(data) || /[?&](?:access|refresh)_token=/i.test(url) ||
    Object.keys(headers || {}).some(key => /^(cookie|authorization)$/i.test(key))
}

export function getBaseURL (target) {
  return baseURLs(origins[target], target + 'Proxy')[0]
}

// 在最底层限制实际 HTTP 请求，分片、定时任务和 DLC 可以共享额度，嵌套调用也不会互相等待。
export default async function request (url, options = {}) {
  const { target = 'api', method: verb = 'GET', params = {}, ...config } = options
  const method = verb.toUpperCase()
  const personal = personalRequest(url, options)
  const absolute = /^(?:[a-z]+:)?\/\//i.test(url)
  // 登录态只发送到 Steam 原站。禁止凭据经过公共反代、跟随跳转或重试到其他节点。
  if (personal && (absolute || config.baseURL || !Object.hasOwn(origins, target) ||
    new URL(url, origins[target]).origin !== new URL(origins[target]).origin)) {
    throw new Error('个人授权请求只允许使用 Steam 原站')
  }
  const bases = personal ? [origins[target]] : config.baseURL ? [config.baseURL] : baseURLs(origins[target], target + 'Proxy')
  const nodes = personal ? [] : proxies()
  const webApi = target === 'api' && !config.baseURL && !absolute
  const keys = webApi && !personal && needsWebApiKey(params, config) ? apiKeys() : []
  const retryable = ['GET', 'HEAD', 'OPTIONS'].includes(method)
  const fields = { l: 'schinese', cc: Config.other.countryCode, language: 'schinese', ...params }
  if (webApi) delete fields.key
  const timeout = Math.max(1, Number(Config.steam.timeout) || 5) * 1000
  const start = Date.now()
  const budget = Math.min(2147483647, Math.ceil(timeout * 3))
  const deadline = start + budget
  const timer = AbortSignal.timeout(budget)
  const session = personal && steamSessionSignal()
  const signal = options.signal || session ? AbortSignal.any([options.signal, session, timer].filter(Boolean)) : timer
  let base = 0
  let node = 0
  let lastError

  // 每次重试重新排队并归还上一轮的并发名额，最多首发一次、重试八次。
  for (let attempt = 0; attempt < 9; attempt++) {
    if (lastError && Date.now() >= deadline) break
    const result = await schedule(async () => {
      const day = moment().format('YYYY-MM-DD')
      const key = await reserveKey(keys, day)
      let success = false
      try {
        signal.throwIfAborted()
        const remaining = deadline - Date.now()
        if (remaining <= 0) throw lastError || new Error('Steam 请求排队超时')
        countRequest(`steam-plugin:api:${day}:${url.split('?')[0]}`)
        const httpOptions = webApi
          ? webApiOptions(method, config, fields, params.key ?? key)
          : { ...config, params: fields }
        const res = await axios.request({
          ...getProxyAgents(nodes[node] || ''),
          ...httpOptions,
          ...(personal && { proxy: false, maxRedirects: 0 }),
          signal,
          method,
          url,
          baseURL: bases[base],
          timeout: Math.min(remaining, timeout)
        })
        if (webApi) checkWebApiResult(res, method)
        success = true
        logger.info(`请求api成功: ${url.split('?')[0]}, 耗时: ${Date.now() - start}ms`)
        return { data: res.data }
      } catch (error) {
        if (error instanceof SteamResultError || signal.aborted || axios.isCancel(error)) throw error
        const status = error.response?.status ?? error.status
        const altBase = base + 1 < bases.length
        const altProxy = node + 1 < nodes.length
        if (status === 429 && key && (keys.length > 1 || !retryable || (!altBase && !altProxy))) {
          coolKey(key)
          if (retryable && keys.length > 1) return { error }
          throw error
        }
        if (!retryable || (status && status !== 429 && status < 500)) throw error
        if (altBase) coolNode(bases[base++])
        else if (altProxy) coolNode(nodes[node++])
        else throw error
        return { error }
      } finally {
        releaseKey(key, day, success)
      }
    }, signal)
    if (!result.error) return result.data
    lastError = result.error
  }
  throw lastError
}

export function get (url, options = {}) {
  const { dedupe, ...config } = options
  const run = () => request(url, { ...config, method: 'GET' })
  // 仅共享明确指定的公开查询，带认证或取消信号的请求保持独立。
  if (!dedupe || config.signal || config.headers || personalRequest(url, config)) return run()
  return singleFlight(JSON.stringify(['get', url, Config.other.countryCode, config]), run)
}

export function post (url, options = {}) {
  return request(url, { ...options, method: 'POST' })
}
