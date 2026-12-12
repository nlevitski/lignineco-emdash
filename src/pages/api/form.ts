import type { APIRoute } from 'astro'
import { validate, notify } from '../../lib/contact'
import { lang, origins } from '../../lib/sites'
const limits = new Map<string, number[]>()
export const POST: APIRoute = async ({ request, url, clientAddress }) => {
  const respond = (status: number, result: object) =>
    Response.json(result, { status, headers: { 'Cache-Control': 'no-store' } })
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return respond(415, {})
  const source = request.headers.get('origin')
  if (source && source !== url.origin && source !== origins[lang(url)]) return respond(403, {})
  if (Number(request.headers.get('content-length')) > 8192) return respond(413, {})
  const raw = await request.text()
  if (raw.length > 8192) return respond(413, {})
  let input
  try {
    input = JSON.parse(raw)
  } catch {
    return respond(400, { errors: {} })
  }
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.website)
    return respond(400, { errors: {} })
  const { data, errors } = validate(input)
  if (Object.keys(errors).length) return respond(400, { errors })
  const now = Date.now()
  for (const [key, times] of limits) if (times.at(-1)! < now - 60000) limits.delete(key)
  const times = (limits.get(clientAddress) ?? []).filter((n) => n > now - 60000)
  if (times.length >= 4) return respond(429, {})
  limits.set(clientAddress, [...times, now])
  const locale = lang(url)
  const success = await notify(data, origins[locale], locale)
  return respond(success ? 200 : 503, { success })
}
