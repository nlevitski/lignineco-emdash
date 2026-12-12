import type { APIRoute } from 'astro'
import { lang, origins } from '../lib/sites'
import { publishedPages } from '../lib/content'

export const GET: APIRoute = async ({ url }) => {
  const locale = lang(url)
  const pages = await publishedPages(locale)
  // pagePath returns only encoded URL segments. Origins are fixed per language.
  const urls = pages
    .filter((page) => page.indexable)
    .map(({ path, translations }) => {
      const links = translations
        .filter((link) => link.indexable)
        .map(
          ({ locale, path }) =>
            `<xhtml:link rel="alternate" hreflang="${locale}" href="${origins[locale]}${path}"/>`,
        )
      return `<url><loc>${origins[locale]}${path}</loc>${links.join('')}</url>`
    })
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
      urls.join('') +
      '</urlset>',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  )
}
