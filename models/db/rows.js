// SQLite 的 raw 查询会把布尔列变成数字。先让 Sequelize 完成类型转换，再去掉模型实例。
export async function findRows (table, options) {
  const rows = await table.findAll(options)
  return rows.map(row => row.dataValues)
}

export async function findRow (table, options) {
  const row = await table.findOne(options)
  return row?.dataValues
}
