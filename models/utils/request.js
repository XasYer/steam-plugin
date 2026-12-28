import axios from 'axios'
import { Config } from '#components'
import { HttpProxyAgent } from 'http-proxy-agent'
import { HttpsProxyAgent } from 'https-proxy-agent'
import { logger, redis } from '#lib'
import moment from 'moment'

const redisKey = 'steam-plugin'
// api请求次数前缀
const redisApiKey = `${redisKey}:api:`
// 429的key前缀
const redis429Key = `${redisKey}:429key:`
// key使用次数前缀
const redisUseKey = `${redisKey}:useKey:`

const cooldownMs = 10 * 60 * 1000
const proxyCooldownMs = 2 * 60 * 1000
const syncIntervalMs = 30 * 1000

const agentCache = new Map()
const proxyCooldownUntil = new Map()
let proxyCursor = 0

// 内存态负载跟踪：实时分散并发请求，避免多请求同时命中同一个 key，并消除每次请求的 N 次 Redis 串行查询。
const inFlight = new Map()
const cooldownUntil = new Map()
const localUses = new Map()
let usageDay = ''
let lastSyncAt = 0
let rrCursor = 0

/** 兼容单字符串、数组及逗号/换行分隔的多节点代理配置。 */
export function parseProxyList (value) {
  if (!value) return []
  const items = Array.isArray(value)
    ? value
    : String(value).split(/[\n,;，；]+/)
  return [...new Set(items.map(item => String(item || '').trim()).filter(Boolean))]
}

function isProxyCooling (node, nowMs = Date.now()) {
  const until = proxyCooldownUntil.get(node)
  if (!until) return false
  if (until <= nowMs) {
    proxyCooldownUntil.delete(node)
    return false
  }
  return true
}

function pickFromPool (nodes, tried = new Set()) {
  const available = nodes.filter(node => !tried.has(node))
  if (!available.length) return ''
  const nowMs = Date.now()
  const healthy = available.filter(node => !isProxyCooling(node, nowMs))
  const pool = healthy.length ? healthy : available
  const chosen = pool[proxyCursor % pool.length]
  proxyCursor = (proxyCursor + 1) % 1000000
  return chosen
}

/** 获取指定目标的候选反代地址列表（支持多节点轮询与故障切换）。 */
export function getBaseURLCandidates (defaultUrl, proxyField) {
  const candidates = []
  for (const tpl of parseProxyList(Config.steam.commonProxy)) {
    candidates.push(tpl.includes('{{url}}') ? tpl.replace('{{url}}', defaultUrl) : tpl.replace(/\/$/, ''))
  }
  if (proxyField) {
    for (const url of parseProxyList(Config.steam[proxyField])) {
      candidates.push(url.replace(/\/$/, ''))
    }
  }
  return candidates.length ? [...new Set(candidates)] : [defaultUrl]
}

export function getBaseURL (defaultUrl, proxyField) {
  return pickFromPool(getBaseURLCandidates(defaultUrl, proxyField)) || defaultUrl
}

/** 按代理地址缓存复用 Agent，支持多代理节点轮询与自动跳过冷却节点。 */
export function getProxyAgents (explicitProxy) {
  const proxy = explicitProxy !== undefined
    ? explicitProxy
    : pickFromPool(parseProxyList(Config.steam.proxy))
  if (!proxy) return {}
  if (agentCache.has(proxy)) return agentCache.get(proxy)
  if (agentCache.size >= 32) {
    const oldest = agentCache.keys().next().value
    if (oldest !== undefined) agentCache.delete(oldest)
  }
  const agents = {
    httpAgent: new HttpProxyAgent(proxy),
    httpsAgent: new HttpsProxyAgent(proxy)
  }
  agentCache.set(proxy, agents)
  return agents
}

function uniqueKeys (keys = Config.steam.apiKey) {
  return [...new Set((keys || []).map(k => String(k || '').trim()).filter(Boolean))]
}

function isCooling (key, nowMs = Date.now()) {
  const until = cooldownUntil.get(key)
  if (!until) return false
  if (until <= nowMs) {
    cooldownUntil.delete(key)
    return false
  }
  return true
}

/** 按当前可用 API Key 数量动态计算并发度；多 Key 自动提升吞吐，429 冷却时自动回落。 */
export function getApiConcurrency ({ min = 4, perKey = 2, max = 16 } = {}) {
  const keys = uniqueKeys()
  const nowMs = Date.now()
  const healthy = keys.filter(k => !isCooling(k, nowMs)).length
  const effective = healthy || keys.length || 1
  return Math.max(min, Math.min(max, effective * perKey))
}

/** 滑动窗口并发池：任意请求完成即立刻拉起下一项，避免分块等待慢尾请求。 */
export async function mapConcurrent (items, concurrency, worker) {
  const list = Array.isArray(items) ? items : [...items]
  if (!list.length) return []
  const limit = Math.max(1, Math.min(list.length, Math.trunc(concurrency) || 1))
  const results = new Array(list.length)
  let next = 0
  async function run () {
    while (next < list.length) {
      const index = next++
      results[index] = await worker(list[index], index)
    }
  }
  await Promise.all(Array.from({ length: limit }, run))
  return results
}

async function syncKeyStats (keys, day) {
  const nowMs = Date.now()
  if (usageDay !== day) {
    localUses.clear()
    usageDay = day
    lastSyncAt = 0
  }
  const hasUnknown = keys.some(k => !localUses.has(k))
  if (!hasUnknown && nowMs - lastSyncAt < syncIntervalMs) return
  lastSyncAt = nowMs

  try {
    const readBatch = list => redis.mGet ? redis.mGet(list) : Promise.all(list.map(k => redis.get(k)))
    const [useValues, coolValues] = await Promise.all([
      readBatch(keys.map(k => `${redisUseKey}${day}:${k}`)),
      readBatch(keys.map(k => `${redis429Key}${k}`))
    ])
    keys.forEach((k, i) => {
      const remote = Number(useValues?.[i]) || 0
      const current = localUses.get(k) || 0
      localUses.set(k, Math.max(current, remote))
      if (coolValues?.[i] && !isCooling(k, nowMs)) {
        cooldownUntil.set(k, nowMs + 60 * 1000)
      }
    })
  } catch { /* Redis 不可用时退化为纯内存均衡 */ }
}

async function acquireKey (keys, tried, day) {
  const all = uniqueKeys(keys)
  if (!all.length) return { key: '', total: 0, allCooling: false, waitSeconds: 0 }

  const nowMs = Date.now()
  if (all.length === 1) {
    const only = all[0]
    if (tried.has(only)) return { key: '', total: 1, allCooling: false, waitSeconds: 0 }
    if (isCooling(only, nowMs)) {
      const waitSeconds = Math.max(1, Math.ceil(((cooldownUntil.get(only) || nowMs) - nowMs) / 1000))
      return { key: '', total: 1, allCooling: true, waitSeconds }
    }
    return { key: only, total: 1, allCooling: false, waitSeconds: 0 }
  }

  await syncKeyStats(all, day)
  const untried = all.filter(k => !tried.has(k))
  if (!untried.length) return { key: '', total: all.length, allCooling: false, waitSeconds: 0 }

  const healthy = untried.filter(k => !isCooling(k, nowMs))
  if (!healthy.length) {
    const earliest = Math.min(...untried.map(k => cooldownUntil.get(k) || nowMs))
    const waitSeconds = Math.max(1, Math.ceil((earliest - nowMs) / 1000))
    return { key: '', total: all.length, allCooling: true, waitSeconds }
  }
  const pool = healthy

  // 优先级：当前并发数最少 -> 今日使用量最少 -> 轮询游标分散，杜绝并发同时扎堆单个 Key。
  const start = rrCursor % pool.length
  let chosen = pool[start]
  let chosenFlight = inFlight.get(chosen) || 0
  let chosenUses = localUses.get(chosen) || 0

  for (let offset = 1; offset < pool.length; offset++) {
    const candidate = pool[(start + offset) % pool.length]
    const flight = inFlight.get(candidate) || 0
    const uses = localUses.get(candidate) || 0
    if (flight < chosenFlight || (flight === chosenFlight && uses < chosenUses)) {
      chosen = candidate
      chosenFlight = flight
      chosenUses = uses
    }
  }
  rrCursor = (rrCursor + 1) % 1000000
  localUses.set(chosen, chosenUses + 1)
  return { key: chosen, total: all.length }
}

/**
 * 通用请求方法
 * @param {string} url
 * @param {import('axios').AxiosRequestConfig} options
 * @returns {Promise<import('axios').AxiosResponse<any>>}
 */
export default async function request (url, options = {}, retry = { count: 0, keys: Config.steam.apiKey, tried: new Set(), triedNodes: new Set(), triedProxies: new Set() }) {
  const steamDefault = 'https://api.steampowered.com'
  const targetDefault = options.defaultBaseURL || steamDefault
  const proxyField = options.proxyField ?? (options.baseURL ? null : 'apiProxy')
  const triedNodes = retry.triedNodes || new Set()
  const triedProxies = retry.triedProxies || new Set()

  const baseCandidates = options.baseURL && !options.proxyField
    ? [options.baseURL]
    : getBaseURLCandidates(targetDefault, proxyField)
  const baseURL = pickFromPool(baseCandidates, triedNodes) || baseCandidates[0]

  const proxyCandidates = parseProxyList(Config.steam.proxy)
  const selectedProxy = proxyCandidates.length ? (pickFromPool(proxyCandidates, triedProxies) || proxyCandidates[0]) : ''
  const { httpAgent, httpsAgent } = selectedProxy ? getProxyAgents(selectedProxy) : {}

  const allKeys = uniqueKeys(retry.keys)
  const tried = retry.tried || new Set()
  const maxRetry = Math.min(Math.max(allKeys.length - 1, 0), 8)
  logger.info(`开始请求api: ${url}`)

  const now = moment().format('YYYY-MM-DD')
  incr(`${redisApiKey}${now}:${url}`)

  const start = Date.now()
  let key = ''
  const isSteamApi = targetDefault === steamDefault && (!options.baseURL || proxyField === 'apiProxy')
  const needKeyFlag = isSteamApi && !options.params?.access_token
  if (needKeyFlag) {
    const picked = await acquireKey(allKeys, tried, now)
    if (picked.allCooling) {
      const err = new Error(`Steam API Key 正在限流冷却中（剩余约 ${picked.waitSeconds} 秒），请稍后再试`)
      err.status = 429
      throw err
    }
    key = picked.key
    if (key && picked.total > 1) {
      logger.info(`获取请求的key: ${key.slice(0, 5)}...${key.slice(-5)}`)
    }
  }

  if (key) {
    inFlight.set(key, (inFlight.get(key) || 0) + 1)
  }

  const reqOptions = { ...options }
  delete reqOptions.proxyField
  delete reqOptions.defaultBaseURL
  const method = String(reqOptions.method || 'GET').toUpperCase()
  const isIdempotent = method === 'GET' || method === 'HEAD' || method === 'OPTIONS'

  try {
    const res = await axios.request({
      url,
      httpAgent,
      httpsAgent,
      ...reqOptions,
      baseURL,
      params: {
        key: key || undefined,
        l: 'schinese',
        cc: Config.other.countryCode,
        language: 'schinese',
        ...reqOptions.params
      },
      timeout: Config.steam.timeout * 1000
    })
    logger.info(`请求api成功: ${url}, 耗时: ${Date.now() - start}ms`)
    if (key) incr(`${redisUseKey}${now}:${key}`, 7)
    return res.data
  } catch (err) {
    const status = err.status ?? err.response?.status
    const hasAltBase = isIdempotent && baseCandidates.length > 1 && baseCandidates.some(node => node !== baseURL && !triedNodes.has(node))
    const hasAltProxy = isIdempotent && selectedProxy && proxyCandidates.length > 1 && proxyCandidates.some(node => node !== selectedProxy && !triedProxies.has(node))

    if (status === 429 && key) {
      // 多 Key 时立刻冷却当前 Key 并切换其他健康 Key；
      // 单 Key 且存在未尝试的备用代理/反代节点时，先尝试切换节点排查是否为节点 IP 限流，所有节点均 429 再冷却 Key。
      const shouldCoolKey = allKeys.length > 1 || (!hasAltBase && !hasAltProxy)
      if (shouldCoolKey) {
        cooldownUntil.set(key, Date.now() + cooldownMs)
        redis.set(`${redis429Key}${key}`, 1, { EX: 60 * 10 }).catch(() => {})
      }
      if (isIdempotent && allKeys.length > 1) {
        tried.add(key)
        if (retry.count < maxRetry && allKeys.some(k => !tried.has(k) && !isCooling(k))) {
          const nextCount = retry.count + 1
          logger.error(`请求api失败: ${url}, 状态码: ${status}, 更换apiKey开始重试第${nextCount}次`)
          return request(url, options, { count: nextCount, keys: allKeys, tried, triedNodes, triedProxies })
        }
      }
    }
    // 仅对幂等请求（GET/HEAD/OPTIONS）自动切换备用反代/代理节点，避免 POST 超时重试导致重复写操作。
    // 切换节点后重置已尝试的 API Key 集合，防止单 Key/多节点场景下切节点后丢失 key 参数。
    const nodeError = !status || status >= 500 || status === 429
    if (isIdempotent && nodeError && hasAltBase) {
      proxyCooldownUntil.set(baseURL, Date.now() + proxyCooldownMs)
      triedNodes.add(baseURL)
      logger.warn(`反代节点请求失败 (${status || err.code || err.message})，切换备用反代节点重试: ${url}`)
      return request(url, options, { count: retry.count, keys: allKeys, tried: new Set(), triedNodes, triedProxies })
    }
    if (isIdempotent && nodeError && hasAltProxy) {
      proxyCooldownUntil.set(selectedProxy, Date.now() + proxyCooldownMs)
      triedProxies.add(selectedProxy)
      logger.warn(`代理节点请求失败 (${status || err.code || err.message})，切换备用代理重试: ${url}`)
      return request(url, options, { count: retry.count, keys: allKeys, tried: new Set(), triedNodes, triedProxies })
    }
    throw err
  } finally {
    if (key) {
      const left = (inFlight.get(key) || 1) - 1
      if (left <= 0) inFlight.delete(key)
      else inFlight.set(key, left)
    }
  }
}

/** 获取脱敏后的多 API Key 负载与健康状态（绝不返回完整明文 Key）。 */
export async function getKeyStatus () {
  const keys = uniqueKeys()
  const day = moment().format('YYYY-MM-DD')
  if (keys.length) await syncKeyStats(keys, day)
  const nowMs = Date.now()
  const items = keys.map(key => {
    const until = cooldownUntil.get(key) || 0
    const coolingSeconds = until > nowMs ? Math.ceil((until - nowMs) / 1000) : 0
    const mask = key.length > 10 ? `${key.slice(0, 4)}...${key.slice(-4)}` : `${key.slice(0, 2)}***`
    return {
      mask,
      inFlight: inFlight.get(key) || 0,
      uses: localUses.get(key) || 0,
      coolingSeconds
    }
  })
  const healthy = items.filter(item => item.coolingSeconds === 0).length
  return {
    day,
    total: items.length,
    healthy,
    cooling: items.length - healthy,
    concurrency: getApiConcurrency(),
    keys: items
  }
}

/**
 * get 请求方法
 * @param {string} url
 * @param {import('axios').AxiosRequestConfig} options
 * @returns {Promise<import('axios').AxiosResponse<any>>}
 */
export async function get (url, options = {}) {
  return await request(url, {
    ...options,
    method: 'GET'
  })
}

/**
 * post 请求方法
 * @param {string} url
 * @param {import('axios').AxiosRequestConfig} options
 * @returns {Promise<import('axios').AxiosResponse<any>>}
 */
export async function post (url, options = {}) {
  return await request(url, {
    ...options,
    method: 'POST'
  })
}

function incr (key, day = 3) {
  redis.incr(key).then((i) => {
    if (i == 1 && day > 0) {
      redis.expire(key, 60 * 60 * 24 * day).catch(() => {})
    }
  }).catch(() => {})
}
