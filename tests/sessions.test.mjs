import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import config from '../astro.config.mjs'

test('Astro sessions use the persistent data mount and survive driver recreation', async (t) => {
  const { entrypoint, config: options } = config.session.driver
  assert.equal(options.base, 'data/sessions')
  const root = await mkdtemp(join(tmpdir(), 'emdash-session-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const resolve = createRequire(import.meta.resolve('astro/config')).resolve
  const { default: driver } = await import(resolve(entrypoint))
  const open = () => driver({ ...options, base: join(root, options.base) })
  await open().setItem('probe', 'saved')
  assert.equal(await open().getItem('probe'), 'saved')
})
