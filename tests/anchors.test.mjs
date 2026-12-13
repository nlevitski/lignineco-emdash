import { test } from 'node:test'
import assert from 'node:assert/strict'
import { anchor, menuLink, cardTarget, sectionIds } from '../src/lib/anchors.ts'

test('Legacy bookmarks and menu links resolve to the same localized sections', () => {
  const old = 'gj1mpx61ywa845mu4uf0t9wi'
  assert.equal(anchor(old, 'en'), 'lignin')
  assert.equal(anchor(old, 'pl'), 'lignina')
  assert.equal(menuLink('/#' + old, 'pl'), '/#lignina')
  assert.equal(menuLink('#lignin', 'pl'), '#lignina')
  assert.equal(menuLink('/other#lignin', 'pl'), '/other#lignin')
  assert.equal(menuLink('/#custom', 'en'), '/#custom')
})
test('Repair only the original oil spill card target', () => {
  const oil = 'epiesv2ys5z4mw4nw6rmbg9k'
  const pharma = 'k9inhrpwt4f2rmh2o76kyztu'
  assert.equal(cardTarget(oil, pharma, 'en'), 'oil-spill')
  assert.equal(cardTarget('other', pharma, 'en'), 'pharmaceuticals')
  assert.equal(cardTarget(oil, 'custom', 'pl'), 'custom')
})
test('IDs are unique within each page and independent of titles', () => {
  const assign = sectionIds('pl')
  assert.equal(assign({ anchor: 'lignin', title: 'New title' }).anchor, 'lignina')
  assert.equal(assign({ anchor: 'lignina' }).anchor, 'lignina-2')
  assert.equal(assign({ anchor: 'menu' }).anchor, 'menu-2')
  assert.equal(assign({ anchor: 'toggle-lignina' }).anchor, 'toggle-lignina-3')
})
