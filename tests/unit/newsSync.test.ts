import { describe, expect, it } from 'vitest'

import { canonicalUrl, dedupeKeyFor, indiaDay, normalizeHeadline, plainText } from '@/lib/newsSync/normalize'
import { fetchGNews } from '@/lib/newsSync/providers/gnews'
import { parseFeed } from '@/lib/newsSync/providers/rss'
import { classifyLocation, decide, guessCategory, withinCoverage, type SourceRules } from '@/lib/newsSync/rules'
import { detectLanguage } from '@/lib/newsSync/runSource'
import type { FetchLike, NormalizedArticle } from '@/lib/newsSync/types'

// All sample data below is invented test data, not real news.
const NOW = new Date('2026-11-14T06:00:00Z')
const article = (over: Partial<NormalizedArticle> = {}): NormalizedArticle => ({
  title: 'Sample headline about Bidar district roads',
  url: 'https://example.com/news/1',
  publishedAt: '2026-11-13T10:00:00Z',
  language: 'en',
  publisherName: 'Example Publisher',
  ...over,
})
const rules = (over: Partial<SourceRules> = {}): SourceRules => ({
  enabled: true,
  autoPublish: true,
  contentUsage: 'headline-link',
  coverageLocations: [],
  ...over,
})

describe('normalising', () => {
  it('makes one canonical address per article', () => {
    expect(canonicalUrl('http://WWW.Example.com/a/b/?utm_source=x&id=2&fbclid=y#top')).toBe('https://example.com/a/b?id=2')
    expect(canonicalUrl('https://example.com/a/b')).toBe(canonicalUrl('https://www.example.com/a/b/?utm_medium=rss'))
  })

  it('compares headlines without punctuation or case, in any script', () => {
    expect(normalizeHeadline('Bidar: New Road Opened!')).toBe(normalizeHeadline('bidar   new road opened'))
    expect(normalizeHeadline('ನಿರ್ಣಾ ಗ್ರಾಮ — ಸುದ್ದಿ')).toBe('ನಿರ್ಣಾ ಗ್ರಾಮ ಸುದ್ದಿ')
  })

  it('fingerprints by canonical URL, else publisher + headline + day', () => {
    expect(dedupeKeyFor(article({ url: 'https://example.com/x?utm_source=a' }))).toBe(dedupeKeyFor(article({ url: 'http://www.example.com/x' })))
    const noUrl = { title: 'Same headline', publisherName: 'P', publishedAt: '2026-11-13T01:00:00Z' }
    expect(dedupeKeyFor({ ...noUrl, url: '' })).toBe(dedupeKeyFor({ ...noUrl, url: '', publishedAt: '2026-11-13T17:00:00Z' }))
    // The day is India's: 23:50 UTC on the 12th is 05:20 IST on the 13th.
    expect(dedupeKeyFor({ ...noUrl, url: '' })).toBe(dedupeKeyFor({ ...noUrl, url: '', publishedAt: '2026-11-12T23:50:00Z' }))
    expect(indiaDay('2026-11-13T18:30:00Z')).toBe('2026-11-14')
  })

  it('turns feed HTML and entities into plain text', () => {
    expect(plainText('<![CDATA[<p>Roads &amp; water <b>update</b></p>]]>')).toBe('Roads & water update')
  })

  it('detects the language from the script of the headline', () => {
    expect(detectLanguage('ನಿರ್ಣಾದಲ್ಲಿ ಸಭೆ', 'en')).toBe('kn')
    expect(detectLanguage('प्रधानमंत्री ने कहा', 'en')).toBe('hi')
    expect(detectLanguage('Plain English', 'en')).toBe('en')
  })
})

describe('RSS / Atom feeds', () => {
  it('reads RSS items (including PIB-style items with only a title and link)', () => {
    const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>
      <item><title><![CDATA[Test release one]]></title><link>https://example.gov.in/pr?id=1</link><guid>pr-1</guid>
        <pubDate>Thu, 13 Nov 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Short text&lt;/p&gt;</description></item>
      <item><title>Test release two</title><link>https://example.gov.in/pr?id=2</link></item>
      <item><title>No link</title></item>
    </channel></rss>`
    const items = parseFeed(xml, { publisherName: 'Test Feed', coverageHint: 'india' })
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({ externalId: 'pr-1', title: 'Test release one', summary: 'Short text', publishedAt: '2026-11-13T10:00:00.000Z' })
    expect(items[1]!.publishedAt).toBeUndefined()
  })

  it('reads Atom entries', () => {
    const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom item</title>
      <link href="https://example.org/a1"/><id>tag:a1</id><updated>2026-11-12T08:00:00Z</updated><summary>Sum</summary></entry></feed>`
    expect(parseFeed(xml, { publisherName: 'Atom' })[0]).toMatchObject({ url: 'https://example.org/a1', externalId: 'tag:a1' })
  })

  it('rejects something that is not a feed', () => {
    expect(() => parseFeed('<html><body>Not a feed</body></html>', { publisherName: 'X' })).toThrow()
  })
})

describe('GNews adapter', () => {
  const response = (status: number, body: unknown) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
  })
  const sample = {
    totalArticles: 1,
    information: { realTimeArticles: { message: 'delayed' } },
    articles: [
      {
        id: 'g1',
        title: 'Test article about Bidar',
        description: 'Test description.',
        content: 'FULL CONTENT MUST NOT BE USED',
        url: 'https://example.com/g1',
        image: 'https://example.com/photo.jpg',
        publishedAt: '2026-11-13T05:00:00Z',
        lang: 'en',
        source: { id: 's', name: 'Example Daily', url: 'https://example.com', country: 'in' },
      },
    ],
  }

  it('asks for English, Indian sources, and keeps headline/description/link only', async () => {
    const calls: string[] = []
    const fetchImpl: FetchLike = async (url) => {
      calls.push(url)
      return response(200, sample)
    }
    const r = await fetchGNews([{ query: 'Bidar', coverageLocation: 'bidar' }], { apiKey: 'TEST-KEY', fetchImpl })
    const u = new URL(calls[0]!)
    expect(u.searchParams.get('lang')).toBe('en')
    expect(u.searchParams.get('country')).toBe('in')
    expect(u.searchParams.get('q')).toBe('Bidar')
    expect(r.articles[0]).toEqual({
      externalId: 'g1',
      title: 'Test article about Bidar',
      summary: 'Test description.',
      url: 'https://example.com/g1',
      publishedAt: '2026-11-13T05:00:00.000Z',
      language: 'en',
      publisherName: 'Example Daily',
      publisherUrl: 'https://example.com',
      publisherCountry: 'in',
      coverageHint: 'bidar',
    })
    expect(JSON.stringify(r.articles)).not.toContain('FULL CONTENT')
    expect(JSON.stringify(r.articles)).not.toContain('photo.jpg')
  })

  it('does nothing without a key, and never reveals the key in errors', async () => {
    expect((await fetchGNews([{ query: 'x', coverageLocation: 'india' }], { fetchImpl: async () => response(200, sample) })).errors[0]).toMatch(/GNEWS_API_KEY/)
    const r = await fetchGNews([{ query: 'a', coverageLocation: 'bidar' }, { query: 'b', coverageLocation: 'bidar' }], {
      apiKey: 'SECRET-123',
      fetchImpl: async () => response(401, {}),
    })
    expect(r.requests).toBe(1) // stops after a bad key
    expect(r.errors.join(' ')).toMatch(/401/)
    expect(JSON.stringify(r)).not.toContain('SECRET-123')
  })

  it('retries once after a rate limit, then succeeds', async () => {
    let n = 0
    const r = await fetchGNews([{ query: 'Bidar', coverageLocation: 'bidar' }], {
      apiKey: 'K',
      retryDelayMs: 0,
      fetchImpl: async () => (++n === 1 ? response(429, {}) : response(200, sample)),
    })
    expect(n).toBe(2)
    expect(r.errors).toEqual([])
    expect(r.articles).toHaveLength(1)
  })
})

describe('location rules', () => {
  it('Nirna only when Nirna is named; a Bidar mention never makes it a Nirna story', () => {
    expect(classifyLocation(article({ title: 'Health camp held in Nirna village' }))).toMatchObject({ location: 'nirna', confident: true })
    expect(classifyLocation(article({ title: 'Bidar district news', coverageHint: 'nirna' }))).toMatchObject({ location: 'bidar', confident: true })
    expect(classifyLocation(article({ title: 'ನಿರ್ಣಾ ಗ್ರಾಮದಲ್ಲಿ ಸಭೆ' }))).toMatchObject({ location: 'nirna' })
    expect(classifyLocation(article({ title: 'ನಿರ್ಣಾದಲ್ಲಿ ಆರೋಗ್ಯ ಶಿಬಿರ' }))).toMatchObject({ location: 'nirna' })
    expect(classifyLocation(article({ title: 'ನಿರ್ಣಾವನ್ನು ತಲುಪಿದ ಬಸ್' }))).toMatchObject({ location: 'nirna' })
  })

  it('the Kannada words for "decision" / "decisive" are not the village name', () => {
    expect(classifyLocation(article({ title: 'ಸಚಿವ ಸಂಪುಟ ಮಹತ್ವದ ನಿರ್ಣಯ ಕೈಗೊಂಡಿದೆ' })).location).toBeUndefined()
    expect(classifyLocation(article({ title: 'ಚುನಾವಣೆಯಲ್ಲಿ ನಿರ್ಣಾಯಕ ಪಾತ್ರ' })).location).toBeUndefined()
    expect(classifyLocation(article({ title: 'ಅನಿರ್ಣಿತ ಫಲಿತಾಂಶ' })).location).toBeUndefined()
    expect(classifyLocation(article({ title: 'Cabinet nirnay on new scheme' })).location).toBeUndefined()
  })

  it('a search/feed hint alone is not confident (except India-wide from Indian sources)', () => {
    expect(classifyLocation(article({ title: 'Local market update', coverageHint: 'bidar' }))).toMatchObject({ location: 'bidar', confident: false })
    expect(classifyLocation(article({ title: 'National scheme launched', coverageHint: 'india', publisherCountry: 'in' }))).toMatchObject({ location: 'india', confident: true })
    expect(classifyLocation(article({ title: 'Something elsewhere' })).location).toBeUndefined()
  })

  it('coverage nests: Nirna ⊂ Bidar ⊂ Karnataka ⊂ India', () => {
    expect(withinCoverage('bidar', ['india'])).toBe(true)
    expect(withinCoverage('india', ['karnataka'])).toBe(false)
  })

  it('guesses a category from the words used', () => {
    expect(guessCategory({ title: 'New school building opened' })).toBe('education')
    expect(guessCategory({ title: 'Hospital adds beds' })).toBe('healthcare')
    expect(guessCategory({ title: 'Unclassifiable item' }, 'government')).toBe('government')
  })
})

describe('publishing rules', () => {
  it('publishes automatically only when every rule passes', () => {
    expect(decide(article(), rules(), NOW)).toEqual({ action: 'publish', reasons: [], location: 'bidar' })
  })

  it('sends uncertain items to review, with reasons', () => {
    const cases: [Partial<NormalizedArticle>, Partial<SourceRules>, RegExp][] = [
      [{ title: 'Market prices today', coverageHint: 'bidar' }, {}, /not named/],
      [{}, { contentUsage: 'unknown' }, /permission/],
      [{ url: 'http://example.com/insecure' }, {}, /secure original link/],
      [{ publishedAt: undefined }, {}, /No publication date/],
      [{ language: 'hi', title: 'Bidar में बैठक' }, {}, /translation/],
      [{}, { autoPublish: false }, /review everything/],
    ]
    for (const [a, r, reason] of cases) {
      const d = decide(article(a), rules(r), NOW)
      expect(d.action, String(reason)).toBe('review')
      expect(d.reasons.join(' ')).toMatch(reason)
    }
  })

  it('excludes disabled or forbidden sources, old items, and other places', () => {
    expect(decide(article(), rules({ enabled: false }), NOW).action).toBe('exclude')
    expect(decide(article(), rules({ contentUsage: 'not-permitted' }), NOW).action).toBe('exclude')
    expect(decide(article({ publishedAt: '2026-10-01T00:00:00Z' }), rules(), NOW).action).toBe('exclude')
    expect(decide(article({ title: 'Story from another state entirely' }), rules(), NOW).action).toBe('exclude')
    expect(decide(article({ title: 'Karnataka cabinet meets' }), rules({ coverageLocations: ['bidar'] }), NOW).action).toBe('exclude')
  })
})
