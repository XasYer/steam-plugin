// 库存、愿望单、通用列表和新增游戏推送共用 hiddenLength。
export function displayLimit (hiddenLength) {
  return Math.max(1, Math.trunc(hiddenLength) || 99)
}

// 按实际进入网格的项目数选列，达到阈值就增加一列。
export function gridColumns (count) {
  if (count >= 50) return 6
  if (count >= 30) return 5
  if (count >= 18) return 4
  if (count >= 5) return 3
  return count > 1 ? 2 : 1
}

// 最后一行只有一项时均分末两行，例如六列下的 6 + 1 改成 4 + 3。
export function gridRows (items, columns) {
  if (!Number.isInteger(columns) || columns < 1) throw new RangeError('列数必须是正整数')
  const rows = []
  for (let i = 0; i < items.length;) {
    const left = items.length - i
    const count = left === columns + 1 ? Math.ceil(left / 2) : columns
    rows.push(items.slice(i, i + count))
    i += count
  }
  return rows
}
