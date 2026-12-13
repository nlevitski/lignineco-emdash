import { anchor, cardTarget } from '../src/lib/anchors.ts'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, mkdtempSync } from 'node:fs'
import { portable } from './portable.mjs'

const file = 'data/data.db'
if (existsSync(file))
  throw Error(
    'Refusing to overwrite ' +
      file +
      '. Import into a new workspace or back up and move the database first.',
  )
mkdirSync('data', { recursive: true })
const staging = mkdtempSync('data/import-') + '/new.db'
if (!process.argv.includes('--offline')) await import('./download.mjs')
const cache = '.cache/strapi'
const { collections } = JSON.parse(readFileSync('seed/seed.json'))
const seed = { version: '1', defaultLocale: 'en', collections, content: {}, menus: [] }
const media = (m) =>
  m ? { $media: { file: 'media/' + m.url.split('/').pop(), alt: m.alternativeText ?? '' } } : null
const seoRows = []
for (const locale of ['en', 'pl']) {
  const d = JSON.parse(readFileSync(cache + '/' + locale + '.json'))
  const add = (name, slug, data) => {
    const source = name + '-' + slug
    ;(seed.content[name] ??= []).push({
      id: source + '-' + locale,
      slug,
      locale,
      status: 'published',
      ...(locale === 'pl' ? { translationOf: source + '-en' } : {}),
      data,
    })
  }
  const { hero, about, footer, feedback } = d
  for (const [slug, section] of [
    ['home', 'main-page'],
    ['sitemap', 'sitemap-page'],
    ['missing', 'not-found'],
  ]) {
    const item = d[section],
      s = item.seo,
      og = s.openGraph ?? {}
    add('pages', slug, {
      title: item.title ?? hero.title,
      description: item.description ?? '',
      button: item.buttonValue ?? '',
      keywords: s.keywords,
      // Keep explicitly entered Open Graph values editable even when they match SEO.
      og_title: og.ogTitle,
      og_description: og.ogDescription,
      og_type: og.ogType || 'website',
      robots: s.metaRobots || (slug === 'missing' ? 'noindex, nofollow' : 'index, follow'),
      structured: s.structuredData,
    })
    const canonical =
      slug === 'missing'
        ? null
        : (locale === 'pl' ? 'https://lignina.pl' : 'https://lignineco.com') +
          (slug === 'home' ? '/' : '/sitemap')
    seoRows.push({ slug, locale, title: s.metaTitle, description: s.metaDescription, canonical })
  }
  const section = (x) => ({ title: x.title, anchor: anchor(x.documentId, 'en') })
  const backgrounds = (x) => ({ background: media(x.background[0]), mobile: media(x.background[1]) })
  add('hero', 'hero', {
    ...section(hero),
    subtitle: hero.subtitle,
    ...backgrounds(hero),
    video: media(hero.heroVideo),
  })
  for (const a of d.articles)
    add('articles', a.documentId, {
      ...section(a),
      position: a.order,
      teaser: portable(a.topContent),
      body: portable(a.content),
      info: a.integratedInfo,
      cover: media(a.image),
      background: media(a.background),
    })
  const features = d['feature-section']
  add('features', 'features', { ...section(features), body: portable(features.article) })
  features.feature_icons.forEach((f, i) =>
    add('icons', f.documentId, {
      title: f.title,
      position: i + 1,
      target: cardTarget(f.documentId, f.article?.documentId, locale),
      picture: media(f.image),
    }),
  )
  add('about', 'about', {
    ...section(about),
    body: portable(about.content),
    products_title: about.productsTitle,
    background: media(about.background[0]),
  })
  about.products.forEach((p, i) =>
    add('products', p.documentId, { title: p.caption, position: i + 1, picture: media(p.image) }),
  )
  add('feedback', 'feedback', { title: feedback.title, ...backgrounds(feedback) })
  add('footer', 'footer', {
    ...section(footer),
    entity: footer.entity,
    email: footer.email,
    country: footer.countryOfOrigin,
    phones: footer.phones.map((p) => p.value).join('\n'),
    map_label: d['sitemap-link'].value,
  })
  seed.menus.push({
    id: 'primary-' + locale,
    name: 'primary',
    label: 'Navigation',
    locale,
    ...(locale === 'pl' ? { translationOf: 'primary-en' } : {}),
    items: d['menu-links'].map((m, i) => ({
      type: 'custom',
      label: m.title,
      url: i ? '/#' + anchor(m.targetDocumentId, locale) : '/',
    })),
  })
}
writeFileSync(cache + '/seed.json', JSON.stringify(seed, null, 2))
execFileSync(
  'pnpm',
  ['exec', 'emdash', 'seed', cache + '/seed.json', '--database', staging, '--uploads-dir', 'uploads'],
  { stdio: 'inherit' },
)
// EmDash 1.7 seed entries cannot carry SEO rows. Populate the native panel on the fresh DB only.
const db = new DatabaseSync(staging)
db.exec('BEGIN')
for (const { slug, locale, title, description, canonical } of seoRows) {
  const { id } = db.prepare('SELECT id FROM ec_pages WHERE slug=? AND locale=?').get(slug, locale)
  db.prepare(
    "INSERT INTO _emdash_seo (collection,content_id,seo_title,seo_description,seo_canonical,seo_no_index) VALUES ('pages',?,?,?,?,?)",
  ).run(id, title, description, canonical, Number(slug === 'missing'))
}
for (const { slug } of collections) {
  const entries = seed.content[slug]
  const { n, groups } = db
    .prepare('SELECT count(*) n,count(distinct translation_group) groups FROM ec_' + slug)
    .get()
  if (n !== entries.length || groups !== n / 2) throw Error('Translation mismatch ' + slug)
}
db.exec('COMMIT')
db.close()
renameSync(staging, file)
console.log('EmDash database ready:', file)
