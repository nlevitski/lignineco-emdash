import { getSiteSettings } from 'emdash'
import type { APIRoute } from 'astro'
import { lang, local, origins } from '../lib/sites'
export const GET: APIRoute = async ({ url }) =>
  new Response(
    'User-agent: *\n' +
      (local(url) || process.env.ENABLE_INDEXING !== 'true' || (await getSiteSettings()).staging
        ? 'Disallow: /\n'
        : 'Disallow: /_emdash/admin\nDisallow: /api/\n') +
      'Sitemap: ' +
      origins[lang(url)] +
      '/sitemap.xml\n',
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
