import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { portable } from '../scripts/portable.mjs'
import { validate, contactRecipients } from '../src/lib/contact.ts'
test('Form accepts Polish names and normalizes international numbers', () => {
  const v = validate({
    email: 'eco@example.org',
    name: 'Łukasz Żółć',
    phone: '+48 123-456-789',
    message: 'Lignina',
  })
  assert.deepEqual(v.errors, {})
  assert.equal(v.data.phone, '+48123456789')
  assert.equal(Object.keys(validate({}).errors).length, 4)
  assert.equal(validate({ phone: '+49aaaa123456' }).errors.phone, 'invalid')
})
test('Portable Text preserves links, formatting and lists', () => {
  const [p] = portable([
    {
      type: 'list',
      format: 'unordered',
      children: [
        {
          type: 'list-item',
          children: [
            {
              type: 'link',
              url: 'https://example.org/',
              children: [{ type: 'text', text: 'Link', bold: true }],
            },
          ],
        },
      ],
    },
  ])
  assert.equal(p.listItem, 'bullet')
  assert.deepEqual(p.children[0].marks, ['strong', p.markDefs[0]._key])
  assert.equal(p.markDefs[0].href, 'https://example.org/')
})
test(
  'Initial import contains linked locales, media and SEO',
  { skip: !existsSync('data/data.db') },
  () => {
    const db = new DatabaseSync('data/data.db', { readOnly: true })
    try {
      const { collections } = JSON.parse(readFileSync('seed/seed.json'))
      // Additional CMS pages can be published in just one language.
      const importedPages = "slug in ('home','sitemap','missing')"
      for (const { slug } of collections) {
        const entries = db
          .prepare(
            'SELECT translation_group, count(distinct locale) AS n FROM ec_' +
              slug +
              (slug === 'pages' ? ' WHERE ' + importedPages : '') +
              ' GROUP BY translation_group',
          )
          .all()
        assert.ok(entries.length && entries.every((x) => x.n === 2), slug)
      }
      const video = db.prepare('SELECT video FROM ec_hero').all()
      assert.equal(JSON.parse(video[0].video).id, JSON.parse(video[1].video).id)
      for (const m of db.prepare('select storage_key from media where status=?').all('ready'))
        assert.ok(existsSync('uploads/' + m.storage_key))
      const pages = db
        .prepare(
          "select * from ec_pages join _emdash_seo on content_id=id where collection='pages' and " +
            importedPages,
        )
        .all()
      assert.equal(pages.length, 6)
      const revision = db.prepare('select data from revisions where id=? and entry_id=?')
      for (const page of pages) {
        const published = JSON.parse(revision.get(page.live_revision_id, page.id).data)
        const label = page.locale + '/' + page.slug
        assert.ok(page.seo_title && page.seo_description, label)
        for (const field of ['og_title', 'og_description', 'og_type', 'robots']) {
          assert.ok(page[field], label + ' ' + field)
          assert.equal(published[field], page[field], label + ' ' + field)
        }
        assert.equal(page.seo_no_index, Number(page.slug === 'missing'), label)
      }
      const pl = pages.find((p) => p.locale === 'pl' && p.slug === 'home')
      assert.ok(pl.og_description && pl.og_description !== pl.seo_description)
      assert.equal(pl.seo_canonical, 'https://lignina.pl/')
    } finally {
      db.close()
    }
  },
)

test('Contact recipients are isolated by site even with a legacy shared target', () => {
  const env = {
    SMTP_TARGET_EMAIL: 'legacy@example.org',
    SMTP_TARGET_EMAIL_EN: 'a@example.org',
    SMTP_TARGET_EMAIL_PL: 'a@example.org,b@example.org',
  }
  assert.equal(contactRecipients('en', env), 'a@example.org')
  assert.equal(contactRecipients('pl', env), 'a@example.org,b@example.org')
  delete env.SMTP_TARGET_EMAIL_EN
  assert.equal(contactRecipients('en', env), undefined)
})
