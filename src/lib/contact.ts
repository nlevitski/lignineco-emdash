import { createTransport } from 'nodemailer'
export function validate(input: Record<string, unknown>) {
  const read = (key: string) => (typeof input[key] === 'string' ? input[key].trim() : '')
  const name = read('name'),
    email = read('email'),
    phone = read('phone').replace(/[\s()-]/g, ''),
    message = read('message')
  const errors: Record<string, string> = {}
  if (!name) errors.name = 'required'
  else if (name.length > 100 || !/^[\p{L}\p{M} '\u2019-]+$/u.test(name))
    errors.name = 'nameInvalidChars'
  if (!email) errors.email = 'required'
  else if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'invalid'
  if (!phone) errors.phone = 'required'
  else if (!/^\+\d{6,14}$/.test(phone)) errors.phone = 'invalid'
  if (!message) errors.message = 'required'
  else if (message.length < 5 || message.length > 1000) errors.message = 'messageLength'
  return { errors, data: { name, email, phone, message } }
}
export function contactRecipients(locale: 'en' | 'pl', env: NodeJS.ProcessEnv) {
  return locale === 'pl' ? env.SMTP_TARGET_EMAIL_PL : env.SMTP_TARGET_EMAIL_EN
}
export async function notify(
  data: ReturnType<typeof validate>['data'],
  site: string,
  locale: 'en' | 'pl',
) {
  const env = process.env
  if (env.CONTACT_ENABLED !== 'true') return false
  const recipients = contactRecipients(locale, env)
  const text = [site, data.name, data.phone, data.email, '', data.message].join('\n')
  const jobs: Promise<unknown>[] = []
  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_API_KEY && env.SMTP_FROM_EMAIL && recipients) {
    const port = Number(env.SMTP_PORT || 465)
    const transport = createTransport({
      host: env.SMTP_HOST,
      port,
      secure: port === 465,
      requireTLS: true,
      connectionTimeout: 8000,
      socketTimeout: 12000,
      auth: { user: env.SMTP_USER, pass: env.SMTP_API_KEY },
    })
    jobs.push(
      transport.sendMail({
        from: env.SMTP_FROM_EMAIL,
        to: recipients,
        subject: 'Lignin Eco · ' + site,
        replyTo: data.email,
        text,
      }),
    )
  }
  if (env.TELEGRAM_TOKEN && env.TELEGRAM_GROUP_CHAT_ID) {
    jobs.push(
      fetch('https://api.telegram.org/bot' + env.TELEGRAM_TOKEN + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ chat_id: env.TELEGRAM_GROUP_CHAT_ID, text }),
      }).then(async (r) => {
        if (!r.ok || !(await r.json()).ok) throw Error('Notification failed')
      }),
    )
  }
  const results = await Promise.allSettled(jobs)
  if (results.some((r) => r.status === 'rejected')) console.warn('Contact notification channel failed')
  return results.some((r) => r.status === 'fulfilled')
}
