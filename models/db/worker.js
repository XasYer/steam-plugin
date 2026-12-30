import { parentPort, workerData } from 'node:worker_threads'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import * as sqlite from 'node:sqlite'
import { migrate } from './migrate.js'

// SQLite 调用与等待文件锁都留在工作线程。此处不能导入会启动插件的模块。
const Database = sqlite.Database ?? sqlite.DatabaseSync
mkdirSync(dirname(workerData), { recursive: true })
const db = new Database(workerData)
db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;')
migrate(db)

const statements = new Map()
const leading = /^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/|;)*/

function prepare (sql) {
  let statement = statements.get(sql)
  if (statement) {
    statements.delete(sql)
  } else {
    // 事务边界只能由 transaction 控制，避免单条 DLC 查询将连接留在事务中。
    const text = sql.replace(leading, '')
    if (!text) throw new Error('SQL 语句不能为空')
    if (/^(?:BEGIN|COMMIT|END|ROLLBACK|SAVEPOINT|RELEASE)\b/i.test(text)) {
      throw new Error('请使用 db.transaction 管理事务')
    }
    statement = db.prepare(sql)
    if (sql.slice(statement.sourceSQL.length).replace(leading, '')) throw new Error('每次数据库调用仅支持一条 SQL 语句')
    if (statements.size >= 128) statements.delete(statements.keys().next().value)
  }
  statements.set(sql, statement)
  return statement
}

function value (input) {
  if (typeof input === 'boolean') return Number(input)
  if (input instanceof Date) return input.toISOString().replace('T', ' ').replace('Z', ' +00:00')
  return input
}

function execute ({ op, sql, params }) {
  if (op === 'ready') return
  if (op === 'close') {
    statements.clear()
    db.close()
    return
  }
  if (op === 'control') return db.exec(sql)
  const statement = prepare(sql)
  if (Array.isArray(params)) return statement[op](...params.map(value))
  const named = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, value(v)]))
  return statement[op](named)
}

parentPort.on('message', request => {
  try {
    parentPort.postMessage({ result: execute(request) })
    if (request.op === 'close') parentPort.close()
  } catch (error) {
    // 错误不附带 SQL 和绑定值，避免将会话信息写入日志。
    const { message, code, errcode, errstr } = error
    parentPort.postMessage({ error: { message, code, errcode, errstr } })
  }
})
