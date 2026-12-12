import type { Page } from './content'
import type { Locale } from './sites'

// Only a single slug is routed by [slug].astro. Keep CMS and legacy paths reserved.
const reserved = new Set(['missing', '404', 'pl', 'api', '_emdash', '_astro', '_image'])
export function pagePath(slug: string) {
  if (!slug || reserved.has(slug) || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]*$/u.test(slug)) return null
  return slug === 'home' ? '/' : '/' + encodeURIComponent(slug)
}

type Link = { locale: Locale; path: string; indexable: boolean }
export type PageRoute = Link & { data: Page; translations: Link[] }

export function pageRoutes(pages: Page[], locale: Locale): PageRoute[] {
  const groups = new Map<string, Link[]>()
  const routes: PageRoute[] = []
  for (const data of pages) {
    const path = pagePath(data.slug)
    if (!path || data.status !== 'published') continue
    const indexable = !data.seo?.noIndex && !/\b(noindex|none)\b/i.test(data.robots ?? '')
    const link = { locale: data.locale, path, indexable }
    const group = data.translationGroup
    const translations = (group && groups.get(group)) || []
    translations.push(link)
    if (group) groups.set(group, translations)
    if (data.locale === locale) routes.push({ ...link, data, translations })
  }
  return routes.sort(
    (a, b) =>
      Number(b.path === '/') - Number(a.path === '/') ||
      (a.data.title || a.data.slug).localeCompare(b.data.title || b.data.slug, locale),
  )
}
