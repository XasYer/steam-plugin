// 原生查询保持 SQLite 返回值。业务方法单独转换日期和布尔列，保持调用方拿到的数据类型。
const flags = ['isBind', 'play', 'state', 'inventory', 'wishlist']

export function row (data) {
  if (!data) return
  for (const field of flags) {
    if (data[field] != null) data[field] = Boolean(Number(data[field]))
  }
  if (data.createdAt) data.createdAt = new Date(data.createdAt)
  if (data.updatedAt) data.updatedAt = new Date(data.updatedAt)
  return data
}
