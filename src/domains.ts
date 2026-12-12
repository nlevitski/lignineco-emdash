import { defineMiddleware } from 'astro:middleware'
import { timingSafeEqual } from 'node:crypto'
import { getDb } from 'emdash/runtime'
import { lang, origin, local } from './lib/sites'

// Until the first passkey is enrolled, only the operator may access the setup wizard.
// The bootstrap password never grants access to an existing EmDash account.
async function guardSetup(request: Request) {
  const password = process.env.EMDASH_SETUP_PASSWORD
  if (!password && local(new URL(request.url))) return
  const db = await getDb()
  const user = await db.selectFrom('users').select('id').limit(1).executeTakeFirst()
  if (user) return
  if (!password) return new Response('Setup locked', { status: 503 })
  const expected = Buffer.from('Basic ' + Buffer.from('setup:' + password).toString('base64'))
  const supplied = Buffer.from(request.headers.get('authorization') ?? '')
  if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) return
  return new Response('Setup requires operator access', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Lignin Eco setup"',
      'Cache-Control': 'private, no-store',
    },
  })
}

// Run before the CMS setup and auth middleware. Only the public file route is shared.
export const onRequest = defineMiddleware(async ({ url, request, redirect }, next) => {
  const pl = lang(url) === 'pl'
  const path = url.pathname
  const host = request.headers.get('host')?.toLowerCase().split(':')[0]
  if (
    host &&
    ![
      'localhost',
      '127.0.0.1',
      'pl.localhost',
      'lignineco.com',
      'lignina.pl',
      'www.lignineco.com',
      'www.lignina.pl',
    ].includes(host)
  )
    return new Response('Unknown host', { status: 421 })
  if (
    !local(url) &&
    !['lignineco.com', 'www.lignineco.com', 'lignina.pl', 'www.lignina.pl'].includes(url.hostname)
  )
    return new Response('Unknown host', { status: 421 })
  // WebAuthn requires a hostname. Astro prints the loopback IP in the dev console.
  if (
    url.hostname === '127.0.0.1' &&
    (path === '/_emdash/admin' || path.startsWith('/_emdash/admin/')) &&
    (request.method === 'GET' || request.method === 'HEAD')
  )
    return redirect(origin(url, 'en') + path + url.search, 302)
  if (path.startsWith('/_emdash') && !path.startsWith('/_emdash/api/media/file/')) {
    if (pl || url.hostname === 'www.lignineco.com') {
      if (path.startsWith('/_emdash/admin') && ['GET', 'HEAD'].includes(request.method))
        return redirect(origin(url, 'en') + '/_emdash/admin', 302)
      return new Response(null, { status: 404 })
    }
    const challenge = await guardSetup(request)
    if (challenge) return challenge
  }
  return next()
})
