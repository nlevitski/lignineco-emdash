import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

const fixture = {
  SMTP_HOST: 'mail.example.com',
  SMTP_USER: 'sender',
  SMTP_API_KEY: 'test-key',
  SMTP_FROM_EMAIL: 'info@example.com',
  CONTACT_ENABLED: 'false',
}

function preload(env) {
  const script = 'console.log(JSON.stringify(process.env))'
  return JSON.parse(
    execFileSync(process.execPath, ['--import', './scripts/emdash-smtp.mjs', '-e', script], { env }),
  )
}

test('EmDash can use shared SMTP independently of the contact form', () => {
  const env = preload(fixture)
  assert.equal(env.EMAIL_SMTP_HOST, fixture.SMTP_HOST)
  assert.equal(env.EMAIL_SMTP_PORT, '465')
  assert.equal(env.EMAIL_SMTP_USER, fixture.SMTP_USER)
  assert.equal(env.EMAIL_SMTP_PASS, fixture.SMTP_API_KEY)
  assert.equal(env.EMAIL_SMTP_FROM_EMAIL, fixture.SMTP_FROM_EMAIL)
  assert.equal(preload({ ...fixture, SMTP_PORT: '587' }).EMAIL_SMTP_PORT, '587')
})

test('incomplete shared SMTP does not enable EmDash mail', () => {
  assert.equal(preload({ ...fixture, SMTP_API_KEY: '' }).EMAIL_SMTP_HOST, undefined)
})

test('a separate EmDash host never receives the shared password', () => {
  const env = preload({ ...fixture, EMAIL_SMTP_HOST: 'other.example.com' })
  assert.equal(env.EMAIL_SMTP_HOST, 'other.example.com')
  assert.equal(env.EMAIL_SMTP_PASS, undefined)
})
