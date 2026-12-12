import { defineMiddleware } from 'astro:middleware'
import { lang, origin } from './lib/sites'

// Migrate the former Next.js locale prefix while retaining query parameters.
export const onRequest = defineMiddleware(async ({ url, redirect }, next) => {
  const path = url.pathname
  if (path === '/pl' || path.startsWith('/pl/')) {
    const target = path.slice(3).replace(/^\/+/, '')
    return redirect(origin(url, 'pl') + '/' + target + url.search, 301)
  }
  if (url.hostname.startsWith('www.')) return redirect(origin(url, lang(url)) + path + url.search, 301)
  return next()
})
