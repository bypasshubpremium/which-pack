import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
const html = read('index.html')
const scripts = readdirSync(new URL('..', import.meta.url)).filter((name) => name.endsWith('.js'))

test('the page allows only its own files and no connections', () => {
  assert.ok(html.includes(`content="default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"`))
  assert.doesNotMatch(html, /\sstyle=|<style|\son[a-z]+=|https?:|(?:src|href)="\//)
})

test('nothing is stored, sent or read as markup', () => {
  assert.ok(scripts.includes('app.js'))
  for (const name of scripts) assert.doesNotMatch(read(name), /localStorage|sessionStorage|indexedDB|cookie|location|history\.|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|console\.|innerHTML|outerHTML|insertAdjacentHTML|eval\(/, name)
})

test('every id the script asks for is in the page', () => {
  const asked = [...read('app.js').matchAll(/byId\('([\w-]+)'\)|renderList\('([\w-]+)'/g)].map((found) => found[1] ?? found[2])
  assert.ok(asked.length > 4)
  for (const id of asked) assert.ok(html.includes(`id="${id}"`), id)
})

test('every unit the logic knows is offered', () => {
  for (const unit of ['g', 'kg', 'ml', 'l', 'pieces']) assert.ok(html.includes(`<option value="${unit}">`), unit)
})

test('both colour schemes, reduced motion and a visible focus are styled, without gradients', () => {
  const css = read('style.css')
  assert.match(css, /prefers-color-scheme: dark/)
  assert.match(css, /prefers-reduced-motion/)
  assert.match(css, /:focus-visible/)
  assert.doesNotMatch(css, /gradient|uppercase|https?:|@import/)
})

test('no field is called "name", so the browser does not offer the person\'s own', () => {
  assert.doesNotMatch(html, /\s(?:id|name)="name"/)
})
