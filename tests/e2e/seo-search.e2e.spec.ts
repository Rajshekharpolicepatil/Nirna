import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { expect, type Page, test } from '@playwright/test'
import { getPayload, type Payload } from 'payload'

import config from '../../src/payload.config.js'
import { projectReference } from '../../src/lib/development/projects.js'
import { fillDevelopmentTexts } from '../helpers/developmentTexts.js'

/**
 * Search engines (Google Search Console milestone), on the LOCAL test server and database:
 * robots.txt, a valid sitemap with published pages only, each in the languages it exists in,
 * self-canonicals with reciprocal hreflang, noindex where a page is not for search, and the
 * Google verification file served as it is. Test records only, removed afterwards.
 */
const base = process.env.E2E_BASE_URL || 'http://localhost:3100'
const run = `seo${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const rich = (text: string) => ({
  root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] }] },
})
const hours = (n: number) => new Date(Date.now() + n * 3600_000).toISOString()
let payload: Payload
const made = { users: [] as number[], projects: [] as number[], meetings: [] as number[], announcements: [] as number[], news: [] as number[] }
const ref = { enOnly: '', draft: '', meeting: '', live: '', expired: '', ownNews: `own-${run}`, importedNews: `imported-${run}` }

type Head = { canonical: string[]; robots: string[]; alternates: Record<string, string>; urls: string[] }
const head = async (page: Page, url: string) => {
  const res = await page.goto(`${base}${url}`)
  await page.waitForLoadState('load')
  // The whole document: Next.js may stream metadata after the first bytes (bots get it up front).
  const h = await page.evaluate(() => {
    const attr = (sel: string, a: string) => [...document.querySelectorAll(sel)].map((e) => e.getAttribute(a) ?? '')
    return {
      canonical: attr('link[rel="canonical"]', 'href'),
      robots: attr('meta[name="robots"]', 'content'),
      alternates: Object.fromEntries([...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((e) => [e.getAttribute('hreflang'), e.getAttribute('href')])),
      urls: [...attr('link[rel="canonical"]', 'href'), ...attr('link[rel="alternate"][hreflang]', 'href'), ...attr('meta[property="og:url"]', 'content')],
    }
  })
  return { status: res?.status() ?? 0, ...(h as Head) }
}

test.describe('Search engines', () => {
  test.describe.configure({ mode: 'serial', timeout: 300_000 })
  test.skip(({ isMobile }) => isMobile, 'server output: checked once')

  test.beforeAll(async () => {
    payload = await getPayload({ config })
    await fillDevelopmentTexts(payload)
    const boss = await payload.create({
      collection: 'users',
      data: { email: `seo-boss-${run}@test.local`, password: 'Kere-dande-7731-Qz', name: 'Seo Boss', role: 'super-admin', accountStatus: 'active' } as never,
    })
    made.users.push(boss.id)
    const asBoss = { overrideAccess: true, user: { ...boss, collection: 'users' } as never }

    // A published project with an English title only, and an unpublished one.
    const p = await payload.create({ collection: 'development-projects', locale: 'en', draft: true, data: { title: `English only road ${run}`, category: 'roads' } as never, ...asBoss })
    made.projects.push(p.id)
    const live = await payload.update({ collection: 'development-projects', id: p.id, locale: 'en', data: { _status: 'published' } as never, ...asBoss })
    ref.enOnly = projectReference(live.id, live.createdAt)
    const d = await payload.create({ collection: 'development-projects', locale: 'en', draft: true, data: { title: `Draft road ${run}`, category: 'roads' } as never, ...asBoss })
    made.projects.push(d.id)
    ref.draft = projectReference(d.id, d.createdAt)

    // A published meeting in both languages.
    const m = await payload.create({ collection: 'meetings', locale: 'en', draft: true, data: { title: `Sabha ${run}`, type: 'gram_sabha', startsAt: hours(24 * 7), venue: 'Hall', agenda: rich('Water supply') } as never, ...asBoss })
    made.meetings.push(m.id)
    await payload.update({ collection: 'meetings', id: m.id, locale: 'kn', draft: true, data: { title: `ಸಭೆ ${run}` } as never, ...asBoss })
    await payload.update({ collection: 'meetings', id: m.id, locale: 'en', data: { _status: 'published' } as never, ...asBoss })
    ref.meeting = m.slug!

    // A live and an expired announcement, both languages.
    const notice = async (title: string, data: Record<string, unknown>) => {
      const a = await payload.create({ collection: 'announcements', locale: 'en', draft: true, data: { title, summary: `About ${title}`, category: 'water', ...data } as never, ...asBoss })
      made.announcements.push(a.id)
      await payload.update({ collection: 'announcements', id: a.id, locale: 'kn', draft: true, data: { title: `ಕನ್ನಡ ${title}` } as never, ...asBoss })
      await payload.update({ collection: 'announcements', id: a.id, locale: 'en', data: { _status: 'published' } as never, ...asBoss })
      return a.slug!
    }
    ref.live = await notice(`Water cut ${run}`, { expiresAt: hours(48) })
    ref.expired = await notice(`Road closed ${run}`, { publishFrom: hours(-48), expiresAt: hours(-24) })

    // NIRNA's own article, and an imported one (another publisher's, summarised with a link).
    const news = async (data: Record<string, unknown>) => {
      const n = await payload.create({ collection: 'news', locale: 'en', data: { category: 'village', coverageLocation: 'nirna', status: 'published', ...data } as never })
      made.news.push(n.id)
    }
    await news({ title: `Own village story ${run}`, slug: ref.ownNews, newsOrigin: 'admin', summary: 'Reported by NIRNA.' })
    await news({
      title: `Imported story ${run}`,
      slug: ref.importedNews,
      newsOrigin: 'external_api',
      sourceName: 'Example Publisher',
      originalArticleUrl: `https://example.com/${run}`,
      sourcePermissionStatus: 'headline-link',
    })
  })

  test.afterAll(async () => {
    for (const id of made.announcements) await payload.delete({ collection: 'announcements', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.meetings) await payload.delete({ collection: 'meetings', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.projects) await payload.delete({ collection: 'development-projects', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.news) await payload.delete({ collection: 'news', id, overrideAccess: true }).catch(() => undefined)
    for (const id of made.users) await payload.delete({ collection: 'users', id, overrideAccess: true }).catch(() => undefined)
  })

  test('robots.txt allows the public site, keeps admin and API out and names the sitemap', async ({ request }) => {
    const res = await request.get(`${base}/robots.txt`)
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('text/plain')
    const text = await res.text()
    expect(text).toContain('Allow: /')
    expect(text).toContain('Disallow: /admin')
    expect(text).toContain('Disallow: /api/')
    expect(text).not.toMatch(/^Disallow: \/$/m)
    expect(text).toContain(`Sitemap: ${base}/sitemap.xml`)
  })

  test('the sitemap is valid XML with published, public pages only, each in its own languages', async ({ page, request }) => {
    const res = await request.get(`${base}/sitemap.xml`)
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('xml')
    const xml = await res.text()
    await page.goto(`${base}/robots.txt`)
    const sm = await page.evaluate((text) => {
      const doc = new DOMParser().parseFromString(text, 'application/xml')
      const entries = [...doc.getElementsByTagName('url')].map((u) => ({
        loc: u.getElementsByTagName('loc')[0]?.textContent ?? '',
        lastmod: u.getElementsByTagName('lastmod')[0]?.textContent ?? '',
        alternates: [...u.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'link')].map((l) => [l.getAttribute('hreflang') ?? '', l.getAttribute('href') ?? '']),
      }))
      return { error: doc.getElementsByTagName('parsererror').length, entries }
    }, xml)
    expect(sm.error, 'well-formed XML').toBe(0)
    const locs = new Set(sm.entries.map((e) => e.loc))
    console.log(`sitemap: ${locs.size} URLs (en ${[...locs].filter((l) => l.startsWith(`${base}/en`)).length}, kn ${[...locs].filter((l) => l.startsWith(`${base}/kn`)).length})`)
    expect(locs.size).toBe(sm.entries.length) // no duplicates
    for (const e of sm.entries) {
      expect(e.loc.startsWith(`${base}/kn`) || e.loc.startsWith(`${base}/en`), e.loc).toBe(true)
      expect(e.loc, 'no private, account or filtered addresses').not.toMatch(/\/(admin|api|resident|login|register|forgot-password|reset-password|verify-email|confirm-email)(\/|$)|\?/)
      if (e.lastmod) expect(Number.isNaN(Date.parse(e.lastmod)), e.loc).toBe(false)
      // hreflang: plain codes; every alternate is itself listed (reciprocal), and lists this one back.
      for (const [lang, href] of e.alternates) {
        expect(['kn', 'en', 'x-default'], e.loc).toContain(lang)
        expect(locs.has(href), `${e.loc} → ${lang} ${href} is listed`).toBe(true)
      }
      if (e.alternates.length) expect(e.alternates.some(([, h]) => h === e.loc), `${e.loc} lists itself`).toBe(true)
    }
    // Development pages and records (Phase 3).
    for (const p of ['/kn/development/projects', '/en/development/projects', '/en/development/finance', '/kn/gram-sabha', '/en/announcements']) expect(locs.has(`${base}${p}`), p).toBe(true)
    expect(locs.has(`${base}/en/development/projects/${ref.enOnly}`), 'published project, English').toBe(true)
    expect(locs.has(`${base}/kn/development/projects/${ref.enOnly}`), 'no Kannada title: no Kannada address').toBe(false)
    expect([...locs].some((l) => l.includes(ref.draft)), 'unpublished project').toBe(false)
    expect(locs.has(`${base}/kn/gram-sabha/${ref.meeting}`) && locs.has(`${base}/en/gram-sabha/${ref.meeting}`), 'meeting in both languages').toBe(true)
    expect(locs.has(`${base}/en/announcements/${ref.live}`), 'live announcement').toBe(true)
    expect([...locs].some((l) => l.endsWith(`/${ref.expired}`)), 'expired announcement').toBe(false)
    // News: NIRNA's own reporting only; imported articles are not listed.
    expect(locs.has(`${base}/en/news/${ref.ownNews}`), 'own article').toBe(true)
    expect([...locs].some((l) => l.endsWith(`/${ref.importedNews}`)), 'imported article').toBe(false)
    const enOnly = sm.entries.find((e) => e.loc === `${base}/en/development/projects/${ref.enOnly}`)!
    expect(Object.fromEntries(enOnly.alternates)).toEqual({ en: enOnly.loc, 'x-default': enOnly.loc })
  })

  test('pages in both languages: self-canonical and reciprocal hreflang', async ({ page }) => {
    for (const p of ['', '/news', '/news/bidar', '/development/projects', '/gram-sabha', '/announcements', '/development/finance', `/gram-sabha/${ref.meeting}`]) {
      const kn = await head(page, `/kn${p}`)
      const en = await head(page, `/en${p}`)
      for (const [h, l] of [[kn, 'kn'], [en, 'en']] as const) {
        expect(h.status, `/${l}${p}`).toBe(200)
        expect(h.canonical, `/${l}${p} canonical`).toEqual([`${base}/${l}${p}`])
        expect(h.robots, `/${l}${p} robots`).toEqual([expect.stringMatching(/^index, follow/)])
        expect(h.alternates, `/${l}${p} hreflang`).toEqual({ kn: `${base}/kn${p}`, en: `${base}/en${p}`, 'x-default': `${base}/kn${p}` })
        for (const u of h.urls) expect(u.startsWith(base), `${u} on this site's address`).toBe(true)
      }
    }
  })

  test('a page in one language: no link to the missing translation; that language is not indexed', async ({ page }) => {
    const en = await head(page, `/en/development/projects/${ref.enOnly}`)
    expect(en.canonical).toEqual([`${base}/en/development/projects/${ref.enOnly}`])
    expect(en.alternates).toEqual({ en: en.canonical[0], 'x-default': en.canonical[0] })
    expect(en.robots).toEqual([expect.stringMatching(/^index/)])
    const kn = await head(page, `/kn/development/projects/${ref.enOnly}`)
    if (kn.status === 200) expect(kn.robots).toEqual([expect.stringMatching(/^noindex/)])
  })

  test('not for search: search results, expired notices, account pages and 404s', async ({ page }) => {
    const search = await head(page, '/en/news?q=water')
    expect(search.robots).toEqual(['noindex, follow'])
    expect(search.canonical).toEqual([`${base}/en/news`])
    const filtered = await head(page, '/en/announcements?category=water')
    expect(filtered.canonical).toEqual([`${base}/en/announcements`])
    expect((await head(page, `/en/announcements/${ref.expired}`)).robots).toEqual(['noindex, follow'])
    // Imported news stays readable but is not offered to search engines; own reporting is.
    const imported = await head(page, `/en/news/${ref.importedNews}`)
    expect(imported.status).toBe(200)
    expect(imported.robots).toEqual(['noindex, follow'])
    expect((await head(page, `/en/news/${ref.ownNews}`)).robots).toEqual([expect.stringMatching(/^index, follow/)])
    expect((await head(page, `/en/announcements/${ref.live}`)).robots).toEqual([expect.stringMatching(/^index, follow/)])
    for (const p of ['/en/login', '/kn/register', '/en/forgot-password', '/en/resident/dashboard']) {
      const h = await head(page, p)
      expect(h.robots, p).toEqual(['noindex, nofollow'])
    }
    // A missing page: one robots tag only (no "index" next to Next.js's "noindex").
    const missing = await head(page, `/en/no-such-page-${run}`)
    expect(missing.status).toBe(404)
    expect(missing.robots).toEqual(['noindex'])
    expect(missing.canonical).toEqual([])
  })

  test('Googlebot gets the tags in the first HTML response (no script needed)', async ({ request }) => {
    const ua = { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }
    const tags = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1])
    const home = await (await request.get(`${base}/en`, { headers: ua })).text()
    expect(tags(home, /<link rel="canonical" href="([^"]+)"/g)).toEqual([`${base}/en`])
    expect(tags(home, /<link rel="alternate" hrefLang="([^"]+)"/g).sort()).toEqual(['en', 'kn', 'x-default'])
    expect(tags(home, /<meta name="robots" content="([^"]+)"/g)).toEqual([expect.stringMatching(/^index, follow/)])
    const missing = await request.get(`${base}/en/no-such-page-${run}`, { headers: ua })
    expect(missing.status()).toBe(404)
    expect(tags(await missing.text(), /<meta name="robots" content="([^"]+)"/g)).toEqual(['noindex'])
  })

  test('the root leads to the Kannada homepage; /kn and /en are their own canonical pages', async ({ request }) => {
    const res = await request.get(`${base}/`, { maxRedirects: 0 })
    expect([307, 308]).toContain(res.status())
    expect(new URL(res.headers().location!, base).pathname).toBe('/kn')
  })

  test('the Google verification file is served as it is, without a language redirect', async ({ request }) => {
    const dir = path.resolve('public')
    // The owner's real file (once added), and a stand-in in Google's exact format for this run only.
    const standIn = `google${Date.now().toString(16)}e2e0.html`
    writeFileSync(path.join(dir, standIn), `google-site-verification: ${standIn}`)
    try {
      const files = readdirSync(dir).filter((f) => /^google[0-9a-f]+(e2e0)?\.html$/i.test(f))
      for (const file of files) {
        const res = await request.get(`${base}/${file}`, { maxRedirects: 0 })
        expect(res.status(), 'verification file').toBe(200)
        expect(res.headers()['content-type']).toContain('text/html')
        // Compared, never printed.
        expect((await res.text()) === readFileSync(path.join(dir, file), 'utf8'), 'same bytes as the file').toBe(true)
      }
    } finally {
      rmSync(path.join(dir, standIn), { force: true })
    }
    // Any other such address is a plain 404, never redirected to a language.
    const absent = await request.get(`${base}/google0000000000000000.html`, { maxRedirects: 0 })
    expect(absent.status()).toBe(404)
  })
})
