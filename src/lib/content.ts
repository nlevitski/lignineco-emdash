import { cardTarget, sectionIds } from './anchors'
import { getEmDashEntry, getEmDashCollection, getMenu } from 'emdash'
import { getDb } from 'emdash/runtime'
import type { PortableTextBlock } from '@portabletext/types'
import { locales, type Locale } from './sites'
import { pageRoutes } from './pages'
export type Media = { meta?: { storageKey?: string }; alt?: string; mimeType?: string; src?: string }
type Section = { title: string; anchor: string; background?: Media; mobile?: Media }
export type Article = Section & {
  position: number
  teaser: PortableTextBlock[]
  body: PortableTextBlock[]
  cover?: Media
  info?: string
}
export type Product = { title: string; picture: Media; position: number; target?: string }
export type Page = {
  id: string
  slug: string
  status: string
  locale: Locale
  translationGroup?: string
  seo?: {
    title: string | null
    description: string | null
    image: string | null
    canonical: string | null
    noIndex: boolean
  }
  title: string
  button?: string
  description?: string
  keywords?: string
  og_title?: string
  og_description?: string
  og_type?: string
  robots?: string
  structured?: unknown
}
type Sections = {
  hero: Section & { subtitle: string; video?: Media }
  features: Section & { body: PortableTextBlock[] }
  about: Section & { body: PortableTextBlock[]; products_title: string }
  feedback: Section
  footer: Section & {
    email: string
    phones: string
    entity: string
    country?: string
    map_label: string
  }
}
export async function publishedPages(locale: Locale) {
  // An unbounded collection query returns all rows in the selected locale.
  const pages = await Promise.all(
    locales.map(async (code) => {
      const result = await getEmDashCollection<'pages', Page>('pages', {
        locale: code,
        status: 'published',
      })
      if (result.error) throw result.error
      return result.entries.map((entry) => entry.data).filter((data) => data.locale === code)
    }),
  )
  // EmDash 1.7 only attaches the native SEO panel to individual entries.
  // Hydrate the collection in one query without changing cached entry objects.
  const rows = await (
    await getDb()
  )
    .selectFrom('_emdash_seo')
    .where('collection', '=', 'pages')
    .select([
      'content_id',
      'seo_title',
      'seo_description',
      'seo_canonical',
      'seo_image',
      'seo_no_index',
    ])
    .execute()
  const seo = new Map(
    rows.map((row) => [
      row.content_id,
      {
        title: row.seo_title,
        description: row.seo_description,
        canonical: row.seo_canonical,
        image: row.seo_image,
        noIndex: row.seo_no_index === 1,
      },
    ]),
  )
  return pageRoutes(
    pages.flat().map((data) => ({ ...data, seo: seo.get(data.id) ?? data.seo })),
    locale,
  )
}
export async function page(slug: string, locale: Locale) {
  const result = await getEmDashEntry<'pages', Page>('pages', slug, { locale })
  if (result.error) throw result.error
  if (!result.entry || result.fallbackLocale) throw Error('Missing page ' + slug + ' ' + locale)
  return result.entry
}
async function section<K extends keyof Sections>(name: K, locale: Locale): Promise<Sections[K]> {
  const result = await getEmDashEntry<K, Sections[K]>(name, name, { locale })
  if (result.error) throw result.error
  if (!result.entry || result.fallbackLocale) throw Error('Missing section ' + name + ' ' + locale)
  return result.entry.data
}
async function list<T extends { position: number }>(name: string, locale: Locale) {
  const result = await getEmDashCollection<string, T>(name, { locale, limit: 100 })
  if (result.error) throw result.error
  return result.entries.map((e) => e.data).sort((a, b) => a.position - b.position)
}
export async function layoutData(locale: Locale, assign = sectionIds(locale)) {
  const [hero, footer, feedback, menu] = await Promise.all([
    section('hero', locale),
    section('footer', locale),
    section('feedback', locale),
    getMenu('primary', { locale }),
  ])
  return { hero: assign(hero), footer: assign(footer), feedback, menu }
}
export async function bodyData(locale: Locale) {
  const [articles, features, icons, about, products] = await Promise.all([
    list<Article>('articles', locale),
    section('features', locale),
    list<Product & { slug: string }>('icons', locale),
    section('about', locale),
    list<Product>('products', locale),
  ])
  return {
    features,
    about,
    articles,
    products,
    icons: icons.map((icon) => ({ ...icon, target: cardTarget(icon.slug, icon.target, locale) })),
  }
}
export function media(m?: Media) {
  const key = m?.meta?.storageKey
  return key
    ? '/_emdash/api/media/file/' + key.split('/').map(encodeURIComponent).join('/')
    : m?.src || ''
}
export function photo(m: Media | undefined, width: number) {
  const href = media(m)
  return href ? '/_image?' + new URLSearchParams({ href, w: String(width), f: 'webp' }) : undefined
}
export function background(m: Media | undefined, width = 1440) {
  const url = photo(m, width)
  return url ? 'url("' + url + '")' : 'none'
}
