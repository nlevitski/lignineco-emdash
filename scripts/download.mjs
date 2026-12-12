import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'

const origin = 'https://lignineco.com'
const tmp = '.cache/strapi'
mkdirSync(tmp + '/media', { recursive: true })
const get = (path) =>
  execFileSync('curl', ['--max-time', '40', '--retry', '2', '-fgsS', origin + path], {
    maxBuffer: 32 * 1024 * 1024,
  })
const queries = {
  'menu-links': 'populate=*&sort=order',
  'sitemap-link': '',
  footer: 'populate=*',
  feedback: 'populate=*',
  'main-page': 'populate[seo][populate]=*',
  'sitemap-page': 'populate[seo][populate]=*',
  'not-found': 'populate[seo][populate]=*',
  hero: 'populate=*',
  'feature-section': 'populate[feature_icons][populate]=*',
  about: 'populate[products][populate][image]=true&populate[background]=true',
  articles: 'populate=*&sort=order&pagination[pageSize]=100',
}
const collected = new Set()
function visit(obj) {
  if (!obj || typeof obj !== 'object') return
  if (obj.url?.startsWith('/uploads/') && obj.mime) {
    if (!/^\/uploads\/[\w.-]+$/.test(obj.url)) throw Error('Unexpected media path ' + obj.url)
    collected.add(obj.url)
    return
  }
  for (const v of Object.values(obj)) visit(v)
}
for (const locale of ['en', 'pl']) {
  const data = {}
  for (const [name, q] of Object.entries(queries)) {
    const result = JSON.parse(get('/api/' + name + '?locale=' + locale + (q ? '&' + q : '')))
    if (!result.data || result.meta?.pagination?.pageCount > 1)
      throw Error('Missing or paginated ' + name)
    data[name] = result.data
  }
  visit(data)
  writeFileSync(tmp + '/' + locale + '.json', JSON.stringify(data, null, 2))
}
for (const url of collected) {
  const local = '../service/public' + url
  const dest = tmp + '/media/' + basename(url)
  writeFileSync(dest, existsSync(local) ? readFileSync(local) : get(url))
}
console.log('Strapi EN + PL, media:', collected.size)
