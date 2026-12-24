const maxLength = 32
const maxValue = 1e12
const spaced = /^\d{1,3}(?:[\s'’]\d{3})+(?:[.,]\d*)?$/

const refuse = (message) => ({ ok: false, message })

function ungroup(parts) {
  const [first, ...rest] = parts
  const valid = /^[1-9]\d{0,2}$/.test(first) && rest.every((part) => /^\d{3}$/.test(part))
  return valid ? parts.join('') : null
}

function splitMixed(body) {
  const mark = body.lastIndexOf('.') > body.lastIndexOf(',') ? '.' : ','
  const parts = body.split(mark)
  if (parts.length !== 2) return null
  const whole = ungroup(parts[0].split(mark === '.' ? ',' : '.'))
  return whole && /^\d*$/.test(parts[1]) ? { whole, fraction: parts[1] } : null
}

function splitBody(body, prefer) {
  if (body.includes('.') && body.includes(',')) return splitMixed(body)
  const parts = body.split(/[.,]/)
  if (parts.length > 2) {
    const grouped = ungroup(parts)
    return grouped && { whole: grouped, fraction: '' }
  }
  const [whole, fraction = ''] = parts
  if (!whole && !fraction) return null
  if (fraction.length !== 3 || !/^[1-9]\d{0,2}$/.test(whole)) return { whole, fraction }
  if (prefer === 'decimal') return { whole, fraction, doubt: 'decimal' }
  return { whole: whole + fraction, fraction: '', doubt: 'whole' }
}

function explain(typed, { whole, fraction, doubt }) {
  if (doubt === 'whole') return `"${typed}" was read as ${whole}, a whole number. For a decimal, type ${typed}0.`
  if (doubt === 'decimal') return `"${typed}" was read as a decimal: ${whole} and ${fraction} thousandths. For the whole number, type ${whole}${fraction}.`
  return ''
}

function stripGroups(body) {
  if (!/[\s'’]/.test(body)) return body
  return spaced.test(body) ? body.replace(/[\s'’]/g, '') : null
}

/**
 * Reads a number typed in "1.234,56" or "1,234.56" style.
 * A single mark before exactly three digits ("1,234") can mean either, so the
 * caller says which to prefer and `note` tells the person how it was read.
 * @param {unknown} text
 * @param {'whole' | 'decimal'} [prefer]
 * @returns {{ ok: true, value: number, note: string } | { ok: false, message: string, empty?: boolean }}
 */
export function parseNumber(text, prefer = 'whole') {
  const typed = String(text ?? '').trim()
  if (!typed) return { ...refuse('Type a number.'), empty: true }
  if (typed.length > maxLength) return refuse('That is too long for a number. Type digits only.')
  const bare = typed.replace(/^\p{Sc}\s*|\s*\p{Sc}$/gu, '')
  const sign = /^[-\u2212]/.test(bare) ? -1 : 1
  const body = stripGroups(bare.replace(/^[-+\u2212]/, ''))
  const parts = body && /^[\d.,]+$/.test(body) ? splitBody(body, prefer) : null
  if (!parts) return refuse(`"${typed}" is not a number. Type it like 1234.56 or 1.234,56.`)
  const size = Number(`${parts.whole || 0}.${parts.fraction || 0}`)
  if (size > maxValue) return refuse('That number is too large. Use one up to 1,000,000,000,000.')
  return { ok: true, value: size ? sign * size : 0, note: explain(typed, parts) }
}

/**
 * @param {number} value
 * @param {string} [locale] the browser's own when left out
 * @param {number} [maxDigits]
 * @param {number} [minDigits]
 * @returns {string}
 */
export function formatNumber(value, locale, maxDigits = 2, minDigits = 0) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: maxDigits, minimumFractionDigits: minDigits }).format(value)
}

/**
 * @param {number} value
 * @param {string} [currency] any text the person typed, or nothing
 * @param {string} [locale]
 * @returns {string}
 */
export function formatMoney(value, currency = '', locale) {
  const small = value !== 0 && Math.abs(value) < 1
  const amount = formatNumber(value, locale, small ? 4 : 2, 2)
  return currency ? `${amount} ${currency}` : amount
}
