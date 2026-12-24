import test from 'node:test'
import assert from 'node:assert/strict'
import { formatMoney, formatNumber, parseNumber } from '../number.js'

const value = (text, prefer) => parseNumber(text, prefer).value

test('both ways of writing thousands and decimals are read', () => {
  for (const text of ['1.234,56', '1,234.56', '1 234,56', '1\u00a0234.56', "1'234.56"]) assert.equal(value(text), 1234.56, text)
  assert.equal(value('1.234.567,8'), 1234567.8)
  assert.equal(value('1,234,567'), 1234567)
})

test('a single comma or dot that can only be a decimal mark is one', () => {
  assert.equal(value('12,5'), 12.5)
  assert.equal(value('12.50'), 12.5)
  assert.equal(value('0,125'), 0.125)
  assert.equal(value(',5'), 0.5)
  assert.equal(value('1234,567'), 1234.567)
  assert.equal(value('1,2340'), 1.234)
  assert.equal(value('12,'), 12)
  assert.equal(parseNumber('0,125').note, '')
})

test('1,234 is read as a whole number by default and the reading is told', () => {
  for (const text of ['1,234', '1.234']) {
    const found = parseNumber(text)
    assert.equal(found.value, 1234)
    assert.equal(found.note, `"${text}" was read as 1234, a whole number. For a decimal, type ${text}0.`)
  }
})

test('a field that expects decimals reads 1,799 as a decimal and says so', () => {
  const found = parseNumber('1,799', 'decimal')
  assert.equal(found.value, 1.799)
  assert.equal(found.note, '"1,799" was read as a decimal: 1 and 799 thousandths. For the whole number, type 1799.')
})

test('signs and currency symbols are accepted', () => {
  assert.equal(value('-5'), -5)
  assert.equal(value('\u22125,5'), -5.5)
  assert.equal(value('+5'), 5)
  assert.equal(value('€12,50'), 12.5)
  assert.equal(value('12.50 $'), 12.5)
  assert.equal(value('₺1.250'), 1250)
})

test('anything that is not clearly a number is refused with a sentence', () => {
  const bad = ['abc', '12 TL', '1,2,3', '1.23.456', '1,234,56', '12,34.5', '0.123.456', '12 34', '1..2', '.', ',', '-', '1e5', 'Infinity', 'NaN', '5-3', '١٢']
  for (const text of bad) {
    const found = parseNumber(text)
    assert.equal(found.ok, false, text)
    assert.match(found.message, /\.$/, text)
  }
})

test('empty, huge and very long input is refused quickly', () => {
  assert.equal(parseNumber('   ').empty, true)
  assert.equal(parseNumber(undefined).empty, true)
  assert.equal(parseNumber('10000000000000').ok, false)
  assert.equal(parseNumber('9'.repeat(40)).ok, false)
  const started = performance.now()
  assert.equal(parseNumber('1 '.repeat(500000)).ok, false)
  assert.ok(performance.now() - started < 500)
})

test('amounts are written with two decimals and the currency text given', () => {
  assert.equal(formatMoney(1234.5, 'TL', 'en-US'), '1,234.50 TL')
  assert.equal(formatMoney(1234.5, '', 'tr-TR'), '1.234,50')
  assert.equal(formatMoney(0.0425, '', 'en-US'), '0.0425')
  assert.equal(formatMoney(0, '', 'en-US'), '0.00')
  assert.equal(formatNumber(12.345, 'en-US', 1), '12.3')
})
