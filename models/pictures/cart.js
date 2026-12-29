import { gamePage, gameFooter, section, mint, ink, muted } from './covers.js'
import { paper, frame, tabs } from './manual.js'

export function cartSheet ({ items, count, owner, invalid, subtotal, country }) {
  const wide = items.length > 14
  const region = country === 'CN' ? '国区' : country
  const p = gamePage('cart', '购物车', `${region}　·　共 ${count} 件商品`, wide ? 1432 : 920, owner)
  const amount = subtotal || '暂无报价'
  frame(p, paper, 32, 150, p.width - 64, 102, tabs[0])
  p.icon('cart', 59, 183, 35, mint)
  p.text('购物车小计', 112, 201, 140, 23, ink, true)
  p.text(amount, 258, 201, p.width - 562, 42, mint, true, 'left', 21)
  p.text(invalid ? '有商品需确认' : '以结算页为准', p.width - 276, 201, 212, 19, invalid ? paper.keys[3] : muted, false, 'right')

  const more = count > items.length ? '仅展示前 ' + items.length + ' 件　·　' : ''
  const top = section(p, 252, '商品明细', more + '加入时价格', 'box', tabs[1])
  const w = wide ? (p.width - 80) / 2 : p.width - 64
  for (const [i, item] of items.entries()) {
    const x = wide && i % 2 ? 48 + w : 32
    const y = top + (wide ? Math.floor(i / 2) : i) * 142
    frame(p, paper, x, y, w, 128)
    p.image(item.image, x + 14, y + 14, 214, 100, 11, { fallback: item.fallback })
    const left = x + 249
    p.text(item.name, left, y + 30, w - 272, 24, ink, true, 'left', 18)
    const desc = [item.kind, item.gift && '礼物', item.invalid && '需确认'].filter(Boolean).join('　·　')
    p.text(desc, left, y + 65, w - 431, 17, item.invalid ? paper.keys[3] : mint, true, 'left', 14)
    const ids = [item.appid && 'AppID ' + item.appid, item.product].filter(Boolean)
    p.text(ids.join('  ·  '), left, y + 97, w - 431, 16, muted, false, 'left', 13)
    p.text(item.price || '暂无报价', x + w - 177, y + 84, 154, 26, ink, true, 'right', 14)
  }
  const rows = wide ? Math.ceil(items.length / 2) : items.length
  return gameFooter(p, top + rows * 142 - 14, '小计来自 Steam 购物车，包含全部商品')
}
