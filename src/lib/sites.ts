import en from '../messages/en.json'
import pl from '../messages/pl.json'
export const messages = { en, pl }
export type Locale = keyof typeof messages
export const origins = { en: 'https://lignineco.com', pl: 'https://lignina.pl' }
export const locales = ['en', 'pl'] as const
export const lang = (url: URL): Locale =>
  ['lignina.pl', 'www.lignina.pl', 'pl.localhost'].includes(url.hostname) ? 'pl' : 'en'
export const local = (url: URL) =>
  ['localhost', '127.0.0.1', 'pl.localhost', '[::1]'].includes(url.hostname)
export function origin(url: URL, locale: Locale) {
  if (!local(url)) return origins[locale]
  const next = new URL(url)
  next.hostname = locale === 'en' ? 'localhost' : 'pl.localhost'
  return next.origin
}
