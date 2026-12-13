import type { Locale } from './sites'

// Section keys are shared between translations. Old Strapi links remain valid bookmarks.
const sections = [
  { legacy: 'b6e5m9h7kk35u4elrvozzpyi', en: 'home', pl: 'start' },
  { legacy: 'gj1mpx61ywa845mu4uf0t9wi', en: 'lignin', pl: 'lignina' },
  { legacy: 's8les7fzruc14put8bzrxmyz', en: 'applications', pl: 'zastosowania' },
  { legacy: 'cfq4g8ezki60mm8qxsg2cf7i', en: 'agriculture', pl: 'rolnictwo' },
  { legacy: 'k9inhrpwt4f2rmh2o76kyztu', en: 'pharmaceuticals', pl: 'farmaceutyka' },
  { legacy: 'ooqwiftsrdfq0eaazu8paii5', en: 'oil-spill', pl: 'wycieki-ropy' },
  { legacy: 'n3vyvj2y6rebbfav35qor2h0', en: 'fuel', pl: 'paliwo' },
  { legacy: 'l21ymtk98yg4ssucu7hnp8e3', en: 'about-us', pl: 'o-nas' },
  { legacy: 'vwylnwfaosxtvf4353kppjdv', en: 'contacts', pl: 'kontakt' },
]
const aliases = new Map<string, (typeof sections)[number]>()
for (const section of sections) {
  for (const key of Object.values(section)) {
    if (aliases.has(key)) throw Error('Duplicate section alias: ' + key)
    aliases.set(key, section)
  }
}

export function anchor(key: string, locale: Locale) {
  return aliases.get(key)?.[locale] ?? key
}

export function menuLink(url: string, locale: Locale) {
  return url.replace(/^(\/?#)([^#]+)$/, (_, prefix, key) => prefix + anchor(key, locale))
}

export function cardTarget(slug: string, target: string | undefined, locale: Locale) {
  // The original English oil spill card was linked to the pharmaceutical article.
  if (slug === 'epiesv2ys5z4mw4nw6rmbg9k' && target === 'k9inhrpwt4f2rmh2o76kyztu')
    return anchor('oil-spill', locale)
  return target && anchor(target, locale)
}

// One allocator per rendered page. Never mutate the CMS cache when assigning IDs.
export function sectionIds(locale: Locale) {
  const used = new Set([
    'menu',
    'burger',
    'language',
    'locales',
    'spacer',
    'up',
    'feedback-section',
    'feedback-form',
    'sent',
    'email-error',
    'name-error',
    'phone-error',
    'message-error',
  ])
  return <T extends { anchor: string }>(section: T) => {
    const key = anchor(section.anchor, locale) || 'section'
    let id = key
    for (let i = 2; used.has(id) || used.has('toggle-' + id); i++) id = key + '-' + i
    used.add(id)
    used.add('toggle-' + id)
    return { ...section, anchor: id }
  }
}
