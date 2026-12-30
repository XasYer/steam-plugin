import { AsyncLocalStorage } from 'node:async_hooks'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { Version } from '#components'

const worker = new Worker(new URL('./worker.js', import.meta.url), {
  workerData: join(Version.pluginPath, 'data', 'data.db'),
  execArgv: []
})
const pending = []
let stopped
let closing

function stop (error) {
  stopped ??= error
  for (const task of pending.splice(0)) task.reject(stopped)
}

worker.on('error', stop)
worker.on('exit', code => stop(new Error('数据库线程已退出，退出码 ' + code)))
worker.on('message', ({ result, error }) => {
  const task = pending.shift()
  if (!pending.length) worker.unref()
  if (error) task.reject(Object.assign(new Error(error.message), error))
  else task.resolve(result)
})

// 工作线程同步处理请求并按序回复。只在有请求时保持进程运行。
function request (op, sql, params) {
  return new Promise((resolve, reject) => {
    if (stopped) return reject(stopped)
    worker.postMessage({ op, sql, params })
    worker.ref()
    pending.push({ resolve, reject })
  })
}

await request('ready')

const contexts = new AsyncLocalStorage()
const root = { tail: Promise.resolve() }

// 外部请求等待完整事务结束。事务中的业务方法自动使用当前队列，嵌套事务使用保存点。
function enqueue (action, { owner, query = false } = {}) {
  const scope = contexts.getStore() ?? root
  if (scope.closed || (owner && owner !== scope)) return Promise.reject(new Error('数据库事务已失效'))
  const result = scope.tail.then(() => {
    // SQLite 可能在约束冲突时自行回滚。此时继续写入会变成独立提交。
    if (scope.failure) throw scope.failure
    return action()
  })
  scope.tail = result.catch(error => {
    // 即使调用方遗漏 await，也不能提交一半成功的迁移。嵌套事务自行回滚到保存点。
    if (query && scope !== root) scope.failure ??= error
  })
  return result
}

function queries (owner) {
  const command = op => (sql, params = []) => enqueue(() => request(op, sql, params), { owner, query: true })
  return { run: command('run'), get: command('get'), all: command('all') }
}

export const { run, get, all } = queries()

export function inTransaction () {
  return !!contexts.getStore()
}

export function transaction (work) {
  const parent = contexts.getStore()
  return enqueue(async () => {
    const scope = { tail: Promise.resolve(), committed: [] }
    await request('control', parent ? 'SAVEPOINT nested' : 'BEGIN IMMEDIATE')
    let result
    try {
      result = await contexts.run(scope, () => work(queries(scope)))
      scope.closed = true
      await scope.tail
      if (scope.failure) throw scope.failure
      await request('control', parent ? 'RELEASE nested' : 'COMMIT')
    } catch (error) {
      scope.closed = true
      scope.failure ??= error
      await scope.tail
      try {
        await request('control', parent ? 'ROLLBACK TO nested; RELEASE nested' : 'ROLLBACK')
      } catch (rollbackError) {
        // 整笔事务已被 SQLite 撤销时，保存点也一起消失。不能让外层继续写入。
        if (parent) parent.failure ??= error
        else if (!rollbackError.message.includes('no transaction is active')) {
          stop(rollbackError)
          await worker.terminate()
          throw new AggregateError([error, rollbackError], '回滚数据库失败，已停止数据库线程')
        }
      }
      throw error
    }
    if (parent) parent.committed.push(...scope.committed)
    else for (const notify of scope.committed) notify()
    return result
  })
}

// 清除登录会话和游戏缓存等内存副作用，必须等待最外层事务提交。
export function afterCommit (notify) {
  const scope = contexts.getStore()
  if (scope) scope.committed.push(notify)
  else notify()
}

export function close () {
  if (contexts.getStore()) return Promise.reject(new Error('事务内不能关闭数据库'))
  return closing ??= enqueue(async () => {
    await request('close')
    stop(new Error('数据库已关闭'))
  })
}
