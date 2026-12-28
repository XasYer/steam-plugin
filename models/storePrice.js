// Steam 提供的折扣百分比可能经过舍入，实际优惠金额用分值相减。
function cents (value, formatted) {
  if (value != null && value !== '' && Number.isSafeInteger(+value) && +value >= 0) return +value
  if (!formatted) return null
  const digits = formatted.replace(/[^\d.,]/g, '')
  if (!/\d/.test(digits)) return null
  const decimal = digits.match(/[.,](\d{1,2})$/)
  const whole = decimal ? digits.slice(0, decimal.index) : digits
  return Number(whole.replace(/\D/g, '')) * 100 + Number(decimal?.[1].padEnd(2, '0') || 0)
}

export function price (game) {
  const { option, free, upcoming } = game
  if (free) return { status: '免费' }
  const current = cents(option?.final_price_in_cents, option?.formatted_final_price)
  if (current == null) return { status: upcoming ? '即将推出' : '暂无报价' }
  const original = cents(option.original_price_in_cents, option.formatted_original_price)
  const saved = Math.max(0, (original || 0) - current)
  const discount = Number(option.discount_pct) || (saved ? Math.round(saved * 100 / original) : 0)
  return { current, original, saved, discount, formatted: option.formatted_final_price }
}

// 同一批商店信息使用同一地区。保留 Steam 的货币符号、前后缀及小数点习惯。
export function currency (prices, country) {
  const sample = prices.find(p => /\d/.test(p.formatted))?.formatted || ({ CN: '¥0', US: '$0' }[country] || '0')
  const prefix = sample.match(/^\D*/)[0]
  const suffix = sample.match(/\D*$/)[0]
  const locale = /,\d{2}\D*$/.test(sample) ? 'de-DE' : 'en-US'
  const normal = new Intl.NumberFormat(locale)
  const fractional = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return value => prefix + (value % 100 ? fractional : normal).format(value / 100) + suffix
}
