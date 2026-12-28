import { HttpProxyAgent } from 'http-proxy-agent'
import { HttpsProxyAgent } from 'https-proxy-agent'
import { Config } from '#components'

const agents = new Map()
const cooldown = new Map()
const cursors = new Map()

export function parseProxyList (value) {
  const nodes = (Array.isArray(value) ? value : [value]).flatMap(v => String(v || '').split(/[\n,;，；]+/))
  return [...new Set(nodes.map(v => v.trim()).filter(Boolean))]
}

export function coolNode (node) {
  if (node) cooldown.set(node, Date.now() + 120000)
}

// 每个节点池单独轮询，避免两个等长的池共用游标时总是选中同一节点。
export function orderNodes (nodes, field) {
  if (nodes.length < 2) return nodes
  const offset = (cursors.get(field) || 0) % nodes.length
  cursors.set(field, offset + 1)
  const ordered = [...nodes.slice(offset), ...nodes.slice(0, offset)]
  const now = Date.now()
  for (const [node, until] of cooldown) if (until <= now) cooldown.delete(node)
  const available = ordered.filter(node => !cooldown.has(node))
  return available.length ? available : ordered.slice(0, 1)
}

export function baseURLs (origin, field) {
  const steam = Config.steam
  const common = parseProxyList(steam.commonProxy)
  const nodes = common.length ? common : parseProxyList(steam[field])
  if (!nodes.length) return [origin]
  return orderNodes(nodes.map(url => url.replace('{{url}}', origin).replace(/\/$/, '')), field)
}

export function proxies () {
  return orderNodes(parseProxyList(Config.steam.proxy), 'proxy')
}

export function getProxyAgents (proxy = proxies()[0]) {
  if (!proxy) return {}
  if (agents.has(proxy)) return agents.get(proxy)
  const options = { keepAlive: true, maxSockets: 16 }
  const value = {
    httpAgent: new HttpProxyAgent(proxy, options),
    httpsAgent: new HttpsProxyAgent(proxy, options),
    proxy: false
  }
  if (agents.size >= 32) agents.delete(agents.keys().next().value)
  agents.set(proxy, value)
  return value
}
