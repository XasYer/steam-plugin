export function personalRequest (url, { params, data, headers } = {}) {
  const hasToken = value => value instanceof URLSearchParams
    ? value.has('access_token') || value.has('refresh_token')
    : value?.access_token != null || value?.refresh_token != null
  return hasToken(params) || hasToken(data) || /[?&](?:access|refresh)_token=/i.test(url) ||
    Object.keys(headers || {}).some(key => /^(cookie|authorization)$/i.test(key))
}

// Web API 还支持自带密钥。它们只跳过服务增强，不改变请求原有的选路和授权方式。
export function privateRequest (url, options = {}) {
  const { params, headers, data } = options
  return personalRequest(url, options) || !!options.auth || !!params?.key || !!data?.key ||
    (data instanceof URLSearchParams && data.has('key')) || /[?&]key=/i.test(url) ||
    Object.keys(headers || {}).some(key => /^x-webapi-key$/i.test(key))
}

// 显式传入 key: undefined 表示匿名查询。自带认证的请求不占用默认 Key 池。
export function needsWebApiKey (params, { headers, data }) {
  if (Object.hasOwn(params, 'key') || params.access_token || params.refresh_token) return false
  if (data instanceof URLSearchParams && ['key', 'access_token', 'refresh_token'].some(field => data.has(field))) return false
  return !headers || !Object.keys(headers).some(name => name.toLowerCase() === 'x-webapi-key')
}

// Web API 的 Key 与业务参数分开传。浏览器表单、外部地址等不走此处。
export function webApiOptions (method, config, params, key) {
  // 重定向可能把自定义凭据头或 POST 原文转发给其他主机。
  const options = { ...config, maxRedirects: 0 }
  if (key) options.headers = { ...config.headers, 'x-webapi-key': key }
  if (method !== 'POST') return { ...options, params }

  // DLC 自带的非表单正文不能与认证参数混用，也不能把令牌退回查询串。
  if (config.data != null && !(config.data instanceof URLSearchParams)) {
    if (params.access_token || params.refresh_token) throw new TypeError('Steam POST 携带令牌时请使用表单正文')
    return { ...options, params }
  }
  const data = new URLSearchParams(config.data)
  for (const [name, value] of Object.entries(params)) {
    if (value != null && !data.has(name)) data.append(name, value)
  }
  return { ...options, data }
}

const reasons = {
  8: '请求参数错误',
  10: '服务繁忙',
  15: '没有操作权限',
  16: '请求超时',
  20: '服务暂时不可用',
  21: '未登录',
  29: '请勿重复操作',
  42: '没有匹配的结果',
  84: '请求过于频繁'
}

export class SteamResultError extends Error {
  constructor (result) {
    const valid = Number.isSafeInteger(result) && result >= 0
    super(valid ? `Steam ${reasons[result] || '请求失败'}（EResult ${result}）` : 'Steam 返回异常，无法确认操作结果')
    this.name = 'SteamResultError'
    if (valid) this.eresult = result
  }
}

// HTTP 200 也可能是业务失败。只检查请求整体的状态，商品等子项可各自失败。
export function checkWebApiResult ({ headers, data, status }, method) {
  const header = headers?.get?.('x-eresult') ?? headers?.['x-eresult'] ?? headers?.['X-EResult']
  const response = data?.response
  for (const code of [header, data?.eresult, response?.eresult]) {
    if (code != null && Number(code) !== 1) throw new SteamResultError(Number(code))
  }
  if ([data?.success, response?.success].some(value => value === false || value === 0)) throw new SteamResultError()
  if (method !== 'POST') return
  // AddFriend 等写接口还会在正文返回独立的操作结果。
  if (response?.result != null && Number(response.result) !== 1) throw new SteamResultError(Number(response.result))
  // 删除、切换等操作允许空的 response。拦截代理返回的 HTML 和没有成功依据的空响应。
  if (response && typeof response === 'object' && !Array.isArray(response)) return
  const empty = data == null || data === '' || (data.constructor === Object && !Object.keys(data).length)
  if (!empty || (header == null && status !== 204)) throw new SteamResultError()
}
