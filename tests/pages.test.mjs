import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pagePath, pageRoutes } from '../src/lib/pages.ts'

function page(slug, locale = 'en', overrides = {}) {
  return { slug, locale, status: 'published', title: slug, ...overrides }
}

test('Page paths are local, single-segment and safe in XML', () => {
  assert.equal(pagePath('home'), '/')
  assert.equal(pagePath('sitemap'), '/sitemap')
  assert.equal(pagePath('o-firmie'), '/o-firmie')
  assert.equal(pagePath('łódź'), '/' + encodeURIComponent('łódź'))
  for (const slug of [
    'missing',
    '404',
    'api',
    'pl',
    '_emdash',
    '',
    null,
    '../foo',
    'a?b',
    'a&b',
    'a/b',
    '<x>',
    'sitemap.xml',
  ]) {
    assert.equal(pagePath(slug), null)
  }
})
test('Published pages use actual translation groups, never a slug match or a language fallback', () => {
  const pages = [
    page('about', 'en', { translationGroup: 'a' }),
    page('o-nas', 'pl', { translationGroup: 'a' }),
    page('about', 'pl'),
    page('draft', 'en', { status: 'draft' }),
    page('archived', 'en', { status: 'archived' }),
    page('missing'),
    page('home'),
  ]
  const en = pageRoutes(pages, 'en')
  assert.deepEqual(
    en.map((item) => item.path),
    ['/', '/about'],
  )
  assert.deepEqual(
    en[1].translations.map((item) => item.path),
    ['/about', '/o-nas'],
  )
  const pl = pageRoutes(pages, 'pl')
  assert.equal(pl.length, 2)
  assert.equal(pl.find((p) => p.path === '/about').translations.length, 1)
})
test('Noindex pages remain routable but drop out of both sitemaps and SEO alternates', () => {
  const pages = [
    page('a', 'en', { translationGroup: 'a' }),
    page('b', 'pl', { translationGroup: 'a', seo: { noIndex: true } }),
    page('c', 'pl', { robots: 'NOINDEX, follow' }),
    page('d', 'pl', { robots: 'none' }),
    page('e', 'pl', { robots: 'index, nofollow' }),
  ]
  const pl = pageRoutes(pages, 'pl')
  assert.equal(pl.length, 4)
  assert.deepEqual(
    pl.filter((p) => p.indexable).map((p) => p.path),
    ['/e'],
  )
  const [en] = pageRoutes(pages, 'en')
  assert.deepEqual(
    en.translations.filter((p) => p.indexable).map((p) => p.path),
    ['/a'],
  )
  pages[0].status = 'draft'
  assert.equal(pageRoutes(pages, 'en').length, 0)
  assert.equal(pageRoutes(pages, 'pl')[0].translations.length, 1)
})
