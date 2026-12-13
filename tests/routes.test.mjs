import { test } from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'node:http'
const dev = process.env.CHECK_SERVER === 'dev'
const localHosts = { 'lignineco.com': 'localhost:4321', 'lignina.pl': 'pl.localhost:4321' }
function get(host, path, headers = {}) {
  if (dev) host = localHosts[host] ?? host
  return new Promise((resolve, reject) => {
    const req = request(
      { hostname: '127.0.0.1', port: 4321, path, headers: { Host: host, ...headers } },
      (res) => {
        const chunks = []
        res
          .on('data', (c) => chunks.push(c))
          .on('end', () =>
            resolve({
              code: res.statusCode,
              headers: res.headers,
              html: Buffer.concat(chunks).toString(),
            }),
          )
      },
    )
    req.on('error', reject)
    req.end()
  })
}
test('Local admin uses localhost for passkeys', { skip: !process.env.CHECK_SERVER }, async () => {
  for (const path of ['/_emdash/admin', '/_emdash/admin/setup?step=admin']) {
    const res = await get('127.0.0.1:4321', path)
    assert.equal(res.code, 302)
    assert.equal(res.headers.location, 'http://localhost:4321' + path)
  }
})
test('Site on 127.0.0.1:4321', { skip: !process.env.CHECK_SERVER }, async () => {
  for (const locale of ['en', 'pl', 'en', 'pl']) {
    const host = locale === 'en' ? 'lignineco.com' : 'lignina.pl'
    const { html, code } = await get(host, '/')
    assert.equal(code, 200)
    assert.ok(html.includes('<html lang="' + locale + '"'))
    assert.match(html, /<meta name="description" content="[^"]+"/)
    assert.ok(html.includes('rel="canonical" href="https://' + host + '/"'))
    assert.ok(html.includes('hreflang="pl" href="https://lignina.pl/"'))
    assert.ok(html.includes('hreflang="en" href="https://lignineco.com/"'))
    assert.ok(!html.includes('<astro-island'))
    assert.equal((html.match(/type="checkbox"/g) || []).length, 6)
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
    assert.equal(new Set(ids).size, ids.length)
    const expected =
      locale === 'en'
        ? ['lignin', 'agriculture', 'pharmaceuticals', 'oil-spill', 'fuel', 'about-us', 'contacts']
        : ['lignina', 'rolnictwo', 'farmaceutyka', 'wycieki-ropy', 'paliwo', 'o-nas', 'kontakt']
    for (const key of expected) assert.ok(html.includes('href="/#' + key + '"'), key)
    assert.ok(html.includes('href="#' + expected[3] + '"'), 'oil spill card')
    for (const [, anchor] of html.matchAll(/href="\/?#([^"]+)"/g))
      assert.ok(html.includes('id="' + anchor + '"'), anchor)
    const video = html.match(/<source src="([^"]+\.mp4)"/)[1]
    assert.equal((await get(host, video, { Range: 'bytes=0-63' })).code, 206)
    const xml = await get(host, '/sitemap.xml')
    assert.equal(xml.code, 200)
    assert.ok(xml.html.includes('<loc>https://' + host + '/</loc>'))
    assert.ok(xml.html.includes('<loc>https://' + host + '/sitemap</loc>'))
    assert.ok(!xml.html.includes('/missing'))
    const sitemap = await get(host, '/sitemap')
    assert.equal(sitemap.code, 200)
    const main = sitemap.html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]
    assert.ok(main.includes('href="/"'))
    assert.doesNotMatch(main, /href="\/(sitemap|missing)"/)
    for (const [, link] of main.matchAll(/href="([^"]+)"/g)) {
      assert.ok(xml.html.includes('<loc>https://' + host + link + '</loc>'))
    }
    assert.ok(
      (await get(host, '/robots.txt')).html.includes('Sitemap: https://' + host + '/sitemap.xml'),
    )
    const missing = await get(host, '/missing')
    assert.equal(missing.code, 404)
    assert.ok(missing.html.includes('<html lang="' + locale + '"'))
  }
  assert.equal(
    (await get('lignineco.com', '/pl/sitemap?ref=x')).headers.location,
    dev ? 'http://pl.localhost:4321/sitemap?ref=x' : 'https://lignina.pl/sitemap?ref=x',
  )
  assert.equal(
    (await get('lignina.pl', '/_emdash/admin')).headers.location,
    dev ? 'http://localhost:4321/_emdash/admin' : 'https://lignineco.com/_emdash/admin',
  )
  assert.equal((await get('lignina.pl', '/_emdash/api/setup/status')).code, 404)
})
