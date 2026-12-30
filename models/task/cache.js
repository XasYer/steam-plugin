import { db } from '#models'

// 保留任务和 DLC 已经使用的批量入口。进度统一经过数据库服务，支持替换和热重载。
export function readMany (keys) {
  return db.pushState.readMany(keys)
}

export function writeMany (entries, ttl) {
  return db.pushState.writeMany(entries, ttl)
}
