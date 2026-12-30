import { service } from '../../components/services/registry.js'
import axios from 'axios'
import { createPool } from './pool.js'
import { coolNode, getProxyAgents, proxies } from './proxy.js'

export const downloadAsset = service('assets.download', downloadAssetImpl, { async: true })

// 避免多张图片同时渲染时各自再发出八个下载请求。
const schedule = createPool(() => 8)

function downloadAssetImpl (url, { timeout = 5000, signal } = {}) {
  return schedule(async () => {
    const nodes = proxies()
    const deadline = AbortSignal.timeout(timeout)
    const combined = signal ? AbortSignal.any([deadline, signal]) : deadline
    let index = 0
    for (;;) {
      try {
        return await axios.get(url, {
          responseType: 'arraybuffer',
          timeout,
          maxContentLength: 16 * 1024 * 1024,
          signal: combined,
          ...getProxyAgents(nodes[index] || '')
        })
      } catch (error) {
        const status = error.response?.status ?? error.status
        if (combined.aborted || index >= Math.min(2, nodes.length - 1) ||
            (status && status !== 429 && status < 500)) throw error
        coolNode(nodes[index++])
      }
    }
  }, signal)
}
