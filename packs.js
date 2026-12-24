import { parseNumber } from './number.js'

export const units = {
  g: { dimension: 'weight', factor: 0.001, base: 'kg', prefer: 'whole' },
  kg: { dimension: 'weight', factor: 1, base: 'kg', prefer: 'decimal' },
  ml: { dimension: 'volume', factor: 0.001, base: 'l', prefer: 'whole' },
  l: { dimension: 'volume', factor: 1, base: 'l', prefer: 'decimal' },
  pieces: { dimension: 'pieces', factor: 1, base: 'piece', prefer: 'whole' },
}

const rules = {
  price: { title: 'Price' },
  count: { title: 'Number in the pack', whole: true, max: 10000, blank: 1 },
  amount: { title: 'Amount' },
  get: { title: 'Offer, packs you take', whole: true, max: 1000, blank: 1 },
  pay: { title: 'Offer, packs you pay for', max: 1000, blank: 1 },
}

const reasons = {
  volume: 'Not compared: some packs are sold by weight and others by volume. How much a litre weighs depends on what is in it (oil is lighter than water, honey much heavier), so a price per kilo and a price per litre cannot be ranked. Use the same kind of unit for every pack.',
  pieces: 'Not compared: some packs are counted in pieces and others measured by weight or volume. A piece has no fixed size, so the two cannot be ranked. Use the same kind of unit for every pack.',
}

const isBlank = (value) => !String(value ?? '').trim()

const wrong = (field, message) => ({ kind: 'error', field, message })

function readField(input, field, prefer) {
  const rule = rules[field]
  if (isBlank(input[field])) return { field, value: rule.blank, note: '' }
  const found = parseNumber(input[field], prefer)
  const fail = (message) => ({ field, message: `${rule.title}: ${message}` })
  if (!found.ok) return fail(found.message)
  if (found.value <= 0) return fail('Use a number above zero.')
  if (rule.whole && !Number.isInteger(found.value)) return fail('Use a whole number.')
  if (found.value > rule.max) return fail(`Use ${rule.max} or less.`)
  return { field, value: found.value, note: found.note && `${rule.title}: ${found.note}` }
}

function missing(input) {
  if (isBlank(input.price)) return isBlank(input.amount) ? 'Add a price and an amount.' : 'Add a price.'
  return isBlank(input.amount) ? 'Add an amount.' : ''
}

function price(values, unit, notes) {
  const cost = values.price * values.pay
  const quantity = values.get * values.count * values.amount * unit.factor
  return { kind: 'ok', dimension: unit.dimension, base: unit.base, cost, quantity, unitPrice: cost / quantity, notes }
}

/**
 * @typedef {{ title: string, price: string, count: string, amount: string, unit: string, get: string, pay: string }} PackInput
 */

/**
 * Turns one row of typed text into a price per kg, l or piece.
 * @param {PackInput} input
 */
export function readPack(input) {
  if (Object.keys(rules).every((field) => isBlank(input[field]))) return { kind: 'empty' }
  if (missing(input)) return { kind: 'incomplete', message: missing(input) }
  if (!Object.hasOwn(units, input.unit)) return wrong('unit', 'Pick a unit from the list.')
  if (isBlank(input.get) !== isBlank(input.pay)) return wrong(isBlank(input.get) ? 'get' : 'pay', 'Offer: fill in both boxes, or leave both empty.')
  const unit = units[input.unit]
  const read = Object.keys(rules).map((field) => readField(input, field, field === 'amount' ? unit.prefer : 'whole'))
  const bad = read.find((item) => item.message)
  if (bad) return wrong(bad.field, bad.message)
  const values = Object.fromEntries(read.map(({ field, value }) => [field, value]))
  if (values.pay > values.get) return wrong('pay', 'Offer: you cannot pay for more packs than you take. Check the two numbers.')
  return price(values, unit, read.map((item) => item.note).filter(Boolean))
}

/**
 * @param {string} title what the person called the pack
 * @param {number} index position of the row, from 0
 * @returns {string}
 */
export function packLabel(title, index) {
  return String(title ?? '').trim() || `Pack ${String.fromCharCode(65 + (index % 26))}`
}

function percentMore(unitPrice, cheapest) {
  const more = (unitPrice / cheapest - 1) * 100
  return more < 1e-9 ? 0 : more
}

function rank(packs) {
  const cheapest = Math.min(...packs.map((pack) => pack.unitPrice))
  return packs
    .toSorted((first, second) => first.unitPrice - second.unitPrice)
    .map(({ index, label, base, cost, quantity, unitPrice }) => ({ index, label, base, cost, quantity, unitPrice, morePercent: percentMore(unitPrice, cheapest) }))
}

/**
 * Ranks the filled rows, or says why they cannot be ranked.
 * @param {PackInput[]} inputs
 */
export function comparePacks(inputs) {
  const read = inputs.map((input, index) => ({ ...readPack(input), index, label: packLabel(input.title, index) }))
  const good = read.filter((item) => item.kind === 'ok')
  const problems = read.filter((item) => item.message).map(({ index, label, field, message }) => ({ index, label, field, message }))
  const notes = good.flatMap((item) => item.notes.map((note) => `${item.label}. ${note}`))
  const dimensions = new Set(good.map((item) => item.dimension))
  if (dimensions.size > 1) {
    const message = dimensions.has('weight') && dimensions.has('volume') ? reasons.volume : reasons.pieces
    return { kind: 'mixed', rows: [], problems, notes, message }
  }
  return { kind: good.length > 1 ? 'ranked' : 'few', rows: rank(good), problems, notes, message: '' }
}
