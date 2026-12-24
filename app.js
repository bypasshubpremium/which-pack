import { formatMoney, formatNumber } from './number.js'
import { comparePacks, packLabel } from './packs.js'

const fewestRows = 2
const mostRows = 26
const names = ['title', 'price', 'count', 'amount', 'unit', 'get', 'pay']

const byId = (id) => document.getElementById(id)
const rows = () => [...byId('rows').children]
const field = (row, name) => row.querySelector(`[name="${name}"]`)
const readRow = (row) => Object.fromEntries(names.map((name) => [name, field(row, name).value]))

function element(tag, className, ...children) {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children)
  return node
}

const perUnit = (row, currency) => `${formatMoney(row.unitPrice, currency)} per ${row.base}`

function moreText({ morePercent }) {
  if (morePercent < 0.005) return 'cheapest'
  return `${formatNumber(morePercent, undefined, morePercent < 1 ? 2 : 1)}% more`
}

function ticket(heading, row, currency) {
  const price = element('strong', 'big', formatMoney(row.unitPrice, currency))
  return [element('span', 'heading', heading), ' ', element('span', 'who', row.label), ' ', price, ' ', element('span', 'per', `per ${row.base}`)]
}

function verdictParts({ kind, rows: ranked, message }, currency) {
  if (kind === 'mixed') return [message]
  if (!ranked.length) return ['Fill in the price and amount of at least two packs.']
  const [best] = ranked
  if (kind === 'few') return [...ticket('So far', best, currency), ' ', element('span', 'per', 'Add a second pack to compare.')]
  const tied = ranked.filter((row) => row.morePercent < 0.005)
  if (tied.length === 1) return ticket('Cheapest', best, currency)
  return ticket('Same price', { ...best, label: tied.map((row) => row.label).join(' and ') }, currency)
}

function renderVerdict(result, currency) {
  const verdict = byId('verdict')
  verdict.className = result.kind === 'mixed' ? 'refused' : result.rows.length ? 'ticket' : 'waiting'
  verdict.replaceChildren(...verdictParts(result, currency))
}

function rankingItem(row, currency, dearest) {
  const bar = element('span', 'bar')
  bar.style.setProperty('--share', String(row.unitPrice / dearest))
  bar.setAttribute('aria-hidden', 'true')
  const detail = `${formatNumber(row.quantity, undefined, 3)} ${row.base === 'piece' ? 'pieces' : row.base} for ${formatMoney(row.cost, currency)}`
  const line = element('span', 'line', element('span', 'who', row.label), ' ', element('span', 'unit', perUnit(row, currency)), ' ', element('span', 'more', moreText(row)))
  return element('li', '', line, bar, element('span', 'detail', detail))
}

function renderRanking({ kind, rows: ranked }, currency) {
  const dearest = Math.max(...ranked.map((row) => row.unitPrice))
  byId('ranking').replaceChildren(...kind === 'ranked' ? ranked.map((row) => rankingItem(row, currency, dearest)) : [])
}

function renderList(id, lines) {
  const list = byId(id)
  if (list.textContent === lines.join('')) return
  list.replaceChildren(...lines.map((line) => element('li', '', line)))
}

function markErrors(problems) {
  for (const [index, row] of rows().entries()) {
    const bad = problems.find((problem) => problem.index === index)?.field
    for (const name of names) field(row, name).setAttribute('aria-invalid', String(name === bad))
  }
}

function render() {
  const result = comparePacks(rows().map(readRow))
  const currency = byId('currency').value.trim()
  renderVerdict(result, currency)
  renderRanking(result, currency)
  renderList('problems', result.problems.map(({ label, message }) => `${label}. ${message}`))
  renderList('notes', result.notes)
  markErrors(result.problems)
}

function relabel() {
  const all = rows()
  for (const [index, row] of all.entries()) {
    row.querySelector('legend').textContent = packLabel('', index)
    const remove = row.querySelector('.remove')
    remove.hidden = all.length <= fewestRows
    remove.setAttribute('aria-label', `Remove ${packLabel(field(row, 'title').value, index)}`)
  }
  byId('add').disabled = all.length >= mostRows
}

function addRow() {
  const unit = rows().length ? field(rows().at(-1), 'unit').value : 'g'
  const row = byId('pack-template').content.firstElementChild.cloneNode(true)
  field(row, 'unit').value = unit
  byId('rows').append(row)
  return row
}

function changed() {
  relabel()
  render()
}

byId('add').addEventListener('click', () => {
  const row = addRow()
  changed()
  field(row, 'title').focus()
})
byId('rows').addEventListener('click', (event) => {
  if (!event.target.matches('.remove')) return
  event.target.closest('.pack').remove()
  changed()
  byId('add').focus()
})
byId('packs').addEventListener('input', changed)
byId('packs').addEventListener('change', changed)
byId('packs').addEventListener('submit', (event) => event.preventDefault())

addRow()
addRow()
changed()
