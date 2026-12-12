// Run before EmDash selects its email provider. Never mix credentials from two accounts.
const env = process.env
const hasCmsTransport = ['HOST', 'PORT', 'SECURE', 'USER', 'PASS'].some(
  (key) => env[`EMAIL_SMTP_${key}`],
)
if (!hasCmsTransport && env.SMTP_HOST && env.SMTP_USER && env.SMTP_API_KEY && env.SMTP_FROM_EMAIL) {
  env.EMAIL_SMTP_HOST = env.SMTP_HOST
  env.EMAIL_SMTP_PORT = env.SMTP_PORT || '465'
  env.EMAIL_SMTP_USER = env.SMTP_USER
  env.EMAIL_SMTP_PASS = env.SMTP_API_KEY
  if (!env.EMAIL_SMTP_FROM && !env.EMAIL_SMTP_FROM_EMAIL) {
    env.EMAIL_SMTP_FROM_EMAIL = env.SMTP_FROM_EMAIL
    env.EMAIL_SMTP_FROM_NAME ||= 'Lignin Eco'
  }
}
