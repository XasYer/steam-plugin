import { join } from 'node:path'
import { format } from 'node:util'
import { Render, Version } from '#components'
import { db } from '#models'
import { logger, redis, segment } from '#lib'
import { importDlcFile, withTimeout } from './loader.js'
import { idPattern, templateFiles } from './paths.js'

function scopedRedis (id) {
  const key = name => 'steam-plugin:dlc:' + id + ':' + name
  const client = { key }
  // 仅包装单键命令，避免多键命令的后续参数越过命名空间。
  for (const method of ['get', 'set', 'setEx', 'expire', 'ttl', 'incr', 'incrBy', 'decr', 'hGet', 'hSet', 'hDel', 'hGetAll']) {
    client[method] = (name, ...args) => redis[method](key(name), ...args)
  }
  client.del = name => redis.del(key(name))
  client.exists = name => redis.exists(key(name))
  return client
}

function scopedDb ({ id, info }) {
  const table = name => {
    if (!idPattern.test(id) || typeof name !== 'string' || !/^[a-zA-Z]\w*$/.test(name)) throw new Error('无效的 DLC 表名')
    return 'dlc_' + id.length + '_' + id + '_' + name
  }

  // DLC 超时后释放写锁，延迟到达的查询由已关闭的事务上下文拒绝。
  const transaction = work => db.transaction(tx => withTimeout(() => work(tx), info.timeout, 'DLC 数据库事务'))

  // 表结构和版本号在同一事务内提交，重载时复用已有版本记录。
  async function migrate (version, up) {
    if (!Number.isSafeInteger(version) || version < 1 || typeof up !== 'function') throw new Error('迁移需要正整数版本和处理函数')
    const key = 'dlc:' + id + ':schema'
    return transaction(async tx => {
      const current = Number((await db.kv.get(key))?.value ?? 0)
      if (current >= version) return false
      if (current !== version - 1) throw new Error('缺少数据库迁移版本 ' + (current + 1))
      await up({ ...tx, table })
      await db.kv.set(key, String(version))
      return true
    })
  }
  const api = { ...db, transaction, table, migrate }
  delete api.close
  return api
}

async function renderLocal (runtime, name, data = {}, options = {}) {
  const root = join(Version.pluginPath, 'dlc', runtime.id, 'resources')
  const { html, canvas } = templateFiles(root, name)
  const ctx = runtime.context()
  const draw = canvas ? async signal => {
    const mod = await importDlcFile(canvas, runtime.revision)
    const render = mod.render || mod.default
    if (typeof render !== 'function') throw new Error('Canvas 模板需要导出 render 函数')
    signal.throwIfAborted()
    const result = await render(data, { ...ctx, signal })
    if (Buffer.isBuffer(result) && !result.length) throw new Error('Canvas 模板返回了空图片')
    if (!Buffer.isBuffer(result)) return result
    return segment.image(result)
  } : undefined
  return Render.render('dlc/' + runtime.id + '/' + name, {
    ...data, tplFile: html, dlcResPath: root.replaceAll('\\', '/') + '/'
  }, { draw, canvasOnly: !html, signal: ctx.signal, themeFields: runtime.themePages.get(name), ...options })
}

export function createServices (runtime) {
  const { id } = runtime
  const logs = []
  const scoped = {}
  const report = (level, message) => logger[level]('[DLC ' + id + '] ' + runtime.redact(message))
  const record = (level, message) => {
    logs.push({ time: Date.now(), level, message: message.slice(0, 500) })
    if (logs.length > 50) logs.shift()
  }
  for (const level of ['info', 'debug', 'warn', 'error']) {
    scoped[level] = (...args) => {
      const message = runtime.redact(format(...args))
      record(level, message)
      report(level, message)
    }
  }
  return {
    db: scopedDb(runtime), redis: scopedRedis(id), logger: scoped, logs, record, report,
    render: (name, data) => renderLocal(runtime, name, data),
    renderTheme: (name, data, options) => renderLocal(runtime, name, data, { ...options, theme: true })
  }
}
