import test from 'node:test'
import assert from 'node:assert/strict'
import { comparePacks, readPack } from '../packs.js'

const pack = (fields) => ({ title: '', price: '', count: '', amount: '', unit: 'g', get: '', pay: '', ...fields })
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`)

test('a multipack is priced per litre', () => {
  const found = readPack(pack({ price: '89,90', count: '6', amount: '330', unit: 'ml' }))
  assert.equal(found.kind, 'ok')
  assert.equal(found.base, 'l')
  assert.equal(found.dimension, 'volume')
  close(found.quantity, 1.98)
  close(found.cost, 89.9)
  close(found.unitPrice, 45.40404040404)
})

test('3 for 2 pays two packs and gets three', () => {
  const found = readPack(pack({ price: '30', amount: '500', get: '3', pay: '2' }))
  close(found.cost, 60)
  close(found.quantity, 1.5)
  close(found.unitPrice, 40)
})

test('second pack half price is 2 for the price of 1.5', () => {
  const found = readPack(pack({ price: '10', amount: '1', unit: 'kg', get: '2', pay: '1,5' }))
  close(found.cost, 15)
  close(found.unitPrice, 7.5)
})

test('pieces are priced per piece', () => {
  const found = readPack(pack({ price: '45', amount: '10', unit: 'pieces' }))
  assert.equal(found.base, 'piece')
  close(found.unitPrice, 4.5)
})

test('1,500 means one and a half kilos but fifteen hundred grams', () => {
  const kilos = readPack(pack({ price: '10', amount: '1,500', unit: 'kg' }))
  const grams = readPack(pack({ price: '10', amount: '1,500', unit: 'g' }))
  close(kilos.quantity, 1.5)
  close(grams.quantity, 1.5)
  assert.match(kilos.notes[0], /^Amount: "1,500" was read as a decimal/)
  assert.match(grams.notes[0], /^Amount: "1,500" was read as 1500/)
})

test('a price like 1.250 is a whole number, and both styles of a full price agree', () => {
  close(readPack(pack({ price: '1.250', amount: '1', unit: 'kg' })).cost, 1250)
  close(readPack(pack({ price: '1.234,56', amount: '1', unit: 'kg' })).cost, 1234.56)
  close(readPack(pack({ price: '1,234.56', amount: '1', unit: 'kg' })).cost, 1234.56)
})

test('blank rows are empty and half filled rows say what is missing', () => {
  assert.equal(readPack(pack({})).kind, 'empty')
  assert.equal(readPack(pack({ title: 'Süt' })).kind, 'empty')
  assert.deepEqual(readPack(pack({ price: '5' })), { kind: 'incomplete', message: 'Add an amount.' })
  assert.deepEqual(readPack(pack({ amount: '5' })), { kind: 'incomplete', message: 'Add a price.' })
  assert.deepEqual(readPack(pack({ count: '6' })), { kind: 'incomplete', message: 'Add a price and an amount.' })
})

test('wrong values name the field and what to do', () => {
  const field = (fields) => {
    const found = readPack(pack({ price: '5', amount: '100', ...fields }))
    assert.equal(found.kind, 'error', JSON.stringify(fields))
    assert.match(found.message, /\.$/)
    return found.field
  }
  assert.equal(field({ price: '0' }), 'price')
  assert.equal(field({ price: '-5' }), 'price')
  assert.equal(field({ price: 'abc' }), 'price')
  assert.equal(field({ amount: '0' }), 'amount')
  assert.equal(field({ count: '2,5' }), 'count')
  assert.equal(field({ count: '100000' }), 'count')
  assert.equal(field({ get: '3' }), 'pay')
  assert.equal(field({ pay: '2' }), 'get')
  assert.equal(field({ get: '2', pay: '3' }), 'pay')
  assert.equal(field({ get: '2,5', pay: '2' }), 'get')
  assert.equal(field({ unit: 'oz' }), 'unit')
  assert.equal(field({ unit: 'constructor' }), 'unit')
})

test('packs are ranked cheapest first with how much more the others cost', () => {
  const rows = [pack({ price: '89,90', count: '6', amount: '330', unit: 'ml' }), pack({ title: 'Şişe büyük', price: '39,90', amount: '1', unit: 'l' })]
  const found = comparePacks(rows)
  assert.equal(found.kind, 'ranked')
  assert.deepEqual(found.rows.map(({ index, label }) => [index, label]), [[1, 'Şişe büyük'], [0, 'Pack A']])
  assert.equal(found.rows[0].morePercent, 0)
  close(found.rows[1].morePercent, 13.794587479)
  assert.equal(rows.length, 2)
})

test('grams and kilos compare with each other', () => {
  const found = comparePacks([pack({ price: '10', amount: '500' }), pack({ price: '18', amount: '1', unit: 'kg' })])
  assert.deepEqual(found.rows.map((row) => row.index), [1, 0])
  close(found.rows[1].morePercent, 11.111111111)
})

test('equal unit prices are zero percent apart', () => {
  const found = comparePacks([pack({ price: '1', amount: '100', unit: 'ml' }), pack({ price: '3', amount: '300', unit: 'ml' })])
  assert.deepEqual(found.rows.map((row) => row.morePercent), [0, 0])
})

test('weight and volume are not compared, and the page says why', () => {
  const found = comparePacks([pack({ price: '10', amount: '500' }), pack({ price: '10', amount: '500', unit: 'ml' })])
  assert.equal(found.kind, 'mixed')
  assert.deepEqual(found.rows, [])
  assert.match(found.message, /weight/)
  assert.match(found.message, /volume/)
  assert.match(found.message, /oil/)
})

test('pieces are not compared with weight or volume', () => {
  const found = comparePacks([pack({ price: '10', amount: '500' }), pack({ price: '10', amount: '6', unit: 'pieces' })])
  assert.equal(found.kind, 'mixed')
  assert.match(found.message, /pieces/)
  assert.match(found.message, /no fixed/)
})

test('unfinished rows are listed and left out of the ranking', () => {
  const found = comparePacks([pack({ price: '10', amount: '500' }), pack({ price: '3' }), pack({}), pack({ price: 'x', amount: '1' })])
  assert.equal(found.kind, 'few')
  assert.equal(found.rows.length, 1)
  assert.deepEqual(found.problems.map(({ index, label }) => [index, label]), [[1, 'Pack B'], [3, 'Pack D']])
})

test('readings carry the name of their pack, and no rows means nothing to say', () => {
  const found = comparePacks([pack({ title: 'Büyük', price: '1.250', amount: '500' }), pack({})])
  assert.match(found.notes[0], /^Büyük\. Price: "1\.250" was read as 1250/)
  assert.deepEqual(comparePacks([]), { kind: 'few', rows: [], problems: [], notes: [], message: '' })
})
