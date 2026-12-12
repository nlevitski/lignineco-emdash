import { defineConfig, memoryCache, sessionDrivers } from 'astro/config'
import node from '@astrojs/node'
import react from '@astrojs/react'
import UnoCSS from 'unocss/astro'
import emdash, { local } from 'emdash/astro'
import { sqlite } from 'emdash/db'

const cached = {
  maxAge: 300,
  tags: [
    'all',
    'pages',
    'hero',
    'articles',
    'features',
    'icons',
    'about',
    'products',
    'feedback',
    'footer',
    'emdash:menu:primary',
    'emdash:settings',
  ],
}
export default defineConfig({
  site: 'https://lignineco.com',
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  // The runtime user can write to the persistent data mount, not node_modules.
  session: { driver: sessionDrivers.fsLite({ base: 'data/sessions' }) },
  server: { host: '127.0.0.1', port: 4321 },
  security: {
    allowedDomains: [
      'lignineco.com',
      'www.lignineco.com',
      'lignina.pl',
      'www.lignina.pl',
      'localhost',
      'pl.localhost',
      '127.0.0.1',
    ].map((hostname) => ({ hostname })),
  },
  i18n: { locales: ['en', 'pl'], defaultLocale: 'en', routing: 'manual' },
  cache: { provider: memoryCache() },
  routeRules: { '/': cached, '/sitemap': cached, '/sitemap.xml': cached },
  integrations: [
    react(),
    UnoCSS(),
    emdash({
      database: sqlite({ url: 'file:./data/data.db' }),
      storage: local({ directory: './uploads', baseUrl: '/_emdash/api/media/file' }),
      admin: { siteName: 'Lignin Eco', locales: ['en', 'pl', 'ru'], favicon: '/favicon.svg' },
      middleware: { outer: './src/domains.ts' },
    }),
  ],
  vite: { server: { strictPort: true } },
})
