import { api } from '#models'

const types = {
  app: { field: 'appid', label: '游戏' },
  sub: { field: 'packageid', label: '套餐' },
  bundle: { field: 'bundleid', label: '捆绑包' }
}

function linesOf (cart) {
  if (Array.isArray(cart?.line_items)) return cart.line_items
  // Steam 的空购物车可能省略 line_items。缺少整个购物车时不能确认操作成功。
  if (cart?.line_items == null && (cart?.is_valid === true || (cart?.subtotal && cart.is_valid !== false))) return []
}

function choices (items, action) {
  return ['找到多个匹配的商品，请指定要' + action + '的商品：', ...items.map(({ type, id, info }) => {
    const price = info.is_free ? '免费' : info.best_purchase_option?.formatted_final_price || '暂无报价'
    return `【${types[type].label}】${info.name}　${price}\n#steam${action}购物车${type}${id}`
  })].join('\n')
}

async function products (type, id, country) {
  const kinds = type ? [type] : Object.keys(types)
  const ids = kinds.map(kind => ({ [types[kind].field]: id }))
  const items = await api.IStoreBrowseService.GetItems(ids, {}, country)
  return kinds.map(kind => ({
    type: kind, id, info: items[type ? id : kind + ':' + id]
  })).filter(item => item.info)
}

// 明确选择套餐或捆绑包时，不能改买 Steam 推荐的其他版本。
function purchase (product) {
  const { type, id, info } = product
  const option = info.best_purchase_option
  if (type !== 'app') {
    const key = types[type].field
    if (Number(option?.[key]) === id) return { key, id }
  } else if (option?.packageid) {
    return { key: 'packageid', id: option.packageid }
  } else if (option?.bundleid) {
    return { key: 'bundleid', id: option.bundleid }
  }
}

export async function readCart (accessToken, country) {
  const cart = await api.IAccountCartService.GetCart(accessToken, country)
  const lines = linesOf(cart)
  if (!lines) throw new Error('未能确认购物车内容，请查看购物车后再操作')
  return { ...cart, line_items: lines }
}

async function confirmedLines (cart, accessToken, country) {
  return linesOf(cart) || (await readCart(accessToken, country)).line_items
}

export async function clearCart (accessToken, country) {
  await api.IAccountCartService.DeleteCart(accessToken)
  const { line_items: lines } = await readCart(accessToken, country)
  return lines.length ? '购物车中仍有商品，请查看购物车确认' : '已清空购物车~'
}

async function add (product, accessToken, country) {
  const { name, is_free: free } = product.info
  if (free) return `${name}是免费游戏哦, 直接入库吧`
  const target = purchase(product)
  if (!target) return `${name}暂时没有可购买的选项哦~`
  const { key, id } = target
  const matches = line => Number(line[key]) === Number(id)
  const { line_items: lines } = await readCart(accessToken, country)
  if (lines.some(matches)) return `${name}已经在购物车中~`
  const result = await api.IAccountCartService.AddItemsToCart(accessToken, { [key]: id }, country)
  const after = await confirmedLines(result?.cart, accessToken, country)
  return after.some(line => matches(line) && line.is_valid !== false)
    ? `已添加${name}到购物车~` : `添加${name}到购物车失败...`
}

// 删除按现有购物车行定位。套餐可能已经下架或不再是应用的首选版本。
async function removalChoices (lines, type, id, country) {
  // 明确指定套餐或捆绑包时，无需再依赖商店仍然在售。
  const lookup = !type || type === 'app'
  let items = {}
  if (lookup) {
    const packages = new Set(lines.map(line => line.packageid).filter(Boolean))
    const ids = [...packages].map(packageid => ({ packageid }))
    if (!packages.size || lines.some(line => Number(line.bundleid) === id)) ids.push({ bundleid: id })
    items = await api.IStoreBrowseService.GetItems([{ appid: id }, ...ids], {}, country)
  }
  const game = items['app:' + id]
  const target = game && purchase({ type: 'app', info: game })
  const candidates = []
  for (const line of lines) {
    const kind = line.packageid ? 'sub' : 'bundle'
    const code = line[types[kind].field]
    if (!code) continue
    const item = items[kind + ':' + code]
    const byNumber = (!type || type === kind) && Number(code) === id
    const byGame = lookup && kind === 'sub' && Number(item?.appid) === id
    const byOption = target && Number(line[target.key]) === Number(target.id)
    if (byNumber || byGame || byOption) {
      const info = item || (byOption && game) || {
        name: types[kind].label + ' ' + code,
        best_purchase_option: { formatted_final_price: line.price_when_added?.formatted_amount }
      }
      candidates.push({ line, type: kind, id: code, info })
    }
  }
  return candidates
}

async function remove (type, id, accessToken, country) {
  const { line_items: lines } = await readCart(accessToken, country)
  if (!lines.length) return '购物车为空~'
  const candidates = await removalChoices(lines, type, id, country)
  if (!candidates.length) return `${id}没有在购物车中~`
  if (candidates.length > 1) {
    const unique = new Set(candidates.map(item => item.type + ':' + item.id))
    if (unique.size !== candidates.length) return '购物车中有多份相同商品，请在 Steam 客户端选择要删除的项目'
    return choices(candidates, '删除')
  }
  const { line, type: kind, id: code, info: { name } } = candidates[0]
  if (!line.line_item_id) return '无法确认商品编号，请查看购物车后再操作'
  const result = await api.IAccountCartService.RemoveItemFromCart(accessToken, line.line_item_id, country)
  const after = await confirmedLines(result, accessToken, country)
  return after.some(item => String(item.line_item_id) === String(line.line_item_id) ||
    Number(item[types[kind].field]) === Number(code))
    ? `删除${name}失败...` : `删除${name}成功~`
}

export async function modifyCart (adding, type, appid, accessToken, country) {
  const id = Number(appid)
  if (!Number.isInteger(id) || id < 1 || id > 0xffffffff) return '请检查商品编号'
  if (!adding) return remove(type, id, accessToken, country)
  const matches = await products(type, id, country)
  if (!matches.length) return `没有获取到${id}的信息`
  if (matches.length > 1) return choices(matches, '添加')
  return add(matches[0], accessToken, country)
}
