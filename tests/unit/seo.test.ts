import type { PayloadRequest } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import type { Facility, News, Place, SiteSetting } from '@/payload-types'
import { docDescription, docImage, pageImage, pageText, withSiteName } from '@/seo/documents'
import { generateDescription, generateImage, generateTitle, generateURL } from '@/seo/generate'
import { newsArticleLd, organizationLd, placeLd } from '@/seo/jsonLd'
import { getSiteUrl } from '@/utilities/siteUrl'

/** SEO: the admin's "Auto-generate" buttons, the website's fallbacks and structured data. */

const site = getSiteUrl()
const SITE_NAMES = { en: 'NIRNA Digital Village', kn: 'ನಿರ್ಣಾ ಡಿಜಿಟಲ್ ಗ್ರಾಮ' } as const

/** A request whose Site Settings come back in the asked language (no database needed). */
const req = {
  payload: {
    findGlobal: vi.fn(async ({ locale }: { locale: 'en' | 'kn' }) => ({
      siteName: SITE_NAMES[locale],
      siteDescription: `Site description in ${locale}`,
      ogImageDefault: { id: 77 },
    })),
  },
} as unknown as PayloadRequest

/** The arguments the plugin passes (the editing context those functions don't use is left out). */
const ask = (collectionSlug: string, doc: Record<string, unknown>, locale = 'en') =>
  ({ collectionSlug, doc, locale, req }) as unknown as Parameters<typeof generateTitle>[0]

const intro = (text: string) => ({ root: { children: [{ children: [{ text }] }] } })
const long = 'Nirna is a village in Bidar district with temples, schools and a weekly market.'

describe('Fallbacks shared by the website and Auto-generate', () => {
  it('adds the site name only when it fits and is not there already', () => {
    expect(withSiteName('Temple', 'NIRNA')).toBe('Temple | NIRNA')
    expect(withSiteName('About NIRNA', 'NIRNA')).toBe('About NIRNA')
    expect(withSiteName('x'.repeat(60), 'NIRNA')).toBe('x'.repeat(60))
  })

  it('a page is described by its first longer block text, else the longest one', () => {
    expect(pageText([{ subtitle: 'Short line' }, { text: long }])).toBe(long)
    expect(pageText([{ subtitle: 'Short line' }, { text: 'Tiny' }])).toBe('Short line')
    expect(pageText([{ content: intro(long) }])).toBe(long)
    expect(pageText(undefined)).toBeUndefined()
  })

  it('pages use their own text and photo; the homepage uses Site Settings instead', () => {
    const about = { slug: 'about', layout: [{ subtitle: long, image: { id: 3 } }] }
    expect(docDescription('pages', about)).toBe(long)
    expect(docImage('pages', about)).toEqual({ id: 3 })
    expect(pageImage([{ heading: 'x' }, { image: 9 }])).toBe(9)
    const home = { slug: 'home', layout: [{ subtitle: long, image: { id: 3 } }] }
    expect(docDescription('pages', home)).toBeUndefined()
    expect(docImage('pages', home)).toBeUndefined()
  })

  it('cuts long descriptions at a word, within the limit', () => {
    const text = docDescription('news', { summary: `${long} ${long} ${long}` }, 150)!
    expect(text.length).toBeLessThanOrEqual(150)
    expect(text.endsWith('…')).toBe(true)
  })
})

describe('Auto-generate (Payload SEO plugin)', () => {
  it('title: the record’s own name with the site name, in the language being edited', async () => {
    expect(await generateTitle(ask('places', { name: 'Hanuman Temple' }, 'en'))).toBe(
      'Hanuman Temple | NIRNA Digital Village',
    )
    expect(await generateTitle(ask('news', { title: 'ಗ್ರಾಮ ಸಭೆ' }, 'kn'))).toBe(
      'ಗ್ರಾಮ ಸಭೆ | ನಿರ್ಣಾ ಡಿಜಿಟಲ್ ಗ್ರಾಮ',
    )
    expect(await generateTitle(ask('pages', { slug: 'home', title: 'Home' }, 'en'))).toBe(
      'NIRNA Digital Village',
    )
  })

  it('description and image: from the record; for the homepage from Site Settings', async () => {
    expect(await generateDescription(ask('news', { summary: 'Gram sabha on Monday.' }, 'en'))).toBe(
      'Gram sabha on Monday.',
    )
    expect(await generateDescription(ask('pages', { slug: 'home' }, 'kn'))).toBe(
      'Site description in kn',
    )
    expect(await generateImage(ask('places', { images: [12, 13] }, 'en'))).toBe(12)
    expect(await generateImage(ask('news', { featuredImage: { id: 5 } }, 'en'))).toBe(5)
    expect(await generateImage(ask('pages', { slug: 'home' }, 'en'))).toBe(77)
    expect(await generateImage(ask('places', { images: [] }, 'en'))).toBe('')
  })

  it('URL: the public address in the language being edited (section-aware)', async () => {
    expect(
      await generateURL(ask('places', { slug: 'hanuman', category: 'temple' }, 'kn')),
    ).toBe(`${site}/kn/places/temples/hanuman`)
    expect(await generateURL(ask('pages', { slug: 'education' }, 'en'))).toBe(
      `${site}/en/education`,
    )
    expect(await generateURL(ask('news', {}, 'en'))).toBe(site)
  })

  it('anything that is not a public page gets nothing', async () => {
    expect(await generateTitle(ask('users', { name: 'x' }, 'en'))).toBe('')
    expect(await generateDescription(ask('audit-log', {}, 'en'))).toBe('')
  })
})

describe('Structured data (schema.org)', () => {
  const settings = { siteName: 'NIRNA Digital Village', logo: null } as unknown as SiteSetting

  it('the organization appears with its name; a logo only once uploaded', () => {
    expect(organizationLd(settings, 'en')).toMatchObject({ '@type': 'Organization', name: 'NIRNA Digital Village' })
    expect(organizationLd(settings, 'en')).not.toHaveProperty('logo')
    const withLogo = { ...settings, logo: { url: '/media/logo.png', width: 400, height: 400 } } as unknown as SiteSetting
    expect(organizationLd(withLogo, 'en')?.logo).toMatchObject({ url: `${site}/media/logo.png` })
  })

  it('a news article: headline up to 110 characters, reporter as author, the village when about Nirna', () => {
    const doc = {
      slug: 'gram-sabha',
      title: 'G'.repeat(130),
      summary: 'Meeting.',
      authorName: 'Asha',
      coverageLocation: 'nirna',
      publishedAt: '2026-11-18T05:00:00.000Z',
      updatedAt: '2026-11-18T06:00:00.000Z',
    } as unknown as News
    const node = newsArticleLd(doc, 'en', 'NIRNA')!
    expect(node).toMatchObject({ '@type': 'NewsArticle', url: `${site}/en/news/gram-sabha`, author: { '@type': 'Person', name: 'Asha' } })
    expect((node.headline as string).length).toBeLessThanOrEqual(110)
    expect(node.about).toBeTruthy()
    const unsigned = newsArticleLd({ ...doc, authorName: null, coverageLocation: 'bidar' } as unknown as News, 'en', 'NIRNA')!
    expect(unsigned.author).toMatchObject({ '@type': 'Organization', name: 'NIRNA' })
    expect(unsigned).not.toHaveProperty('about')
  })

  it('a place: typed by category; contacts only when verified, map position only when coordinates are verified', () => {
    const temple = {
      slug: 'hanuman',
      name: 'Hanuman Temple',
      category: 'temple',
      summary: 'Old temple.',
      address: 'Main road\nNirna',
      locality: 'Nirna',
      contact: { phone: '08482 000000', email: 'temple@example.org' },
      verificationStatus: 'unverified',
      coordinatesVerified: false,
      latitude: 17.9,
      longitude: 77.3,
    } as unknown as Place
    const node = placeLd('places', temple, 'en')!
    expect(node).toMatchObject({ '@type': 'PlaceOfWorship', url: `${site}/en/places/temples/hanuman` })
    for (const key of ['address', 'telephone', 'email', 'geo']) expect(node, key).not.toHaveProperty(key)

    const verified = placeLd('places', { ...temple, verificationStatus: 'verified', coordinatesVerified: true } as Place, 'en')!
    expect(verified).toMatchObject({
      telephone: '08482 000000',
      email: 'temple@example.org',
      address: { streetAddress: 'Main road, Nirna', addressLocality: 'Nirna' },
      geo: { latitude: 17.9, longitude: 77.3 },
    })

    const clinic = { slug: 'phc', name: 'PHC', category: 'clinic', phone: '1', verificationStatus: 'verified' } as unknown as Facility
    expect(placeLd('facilities', clinic, 'kn')).toMatchObject({ '@type': 'MedicalClinic', url: `${site}/kn/healthcare/phc`, telephone: '1' })
  })
})
