import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { hreflangCodes } from '@/i18n/config'
import { config as proxyConfig } from '@/proxy'
import { languageAlternates } from '@/seo/metadata'
import { getSiteUrl } from '@/utilities/siteUrl'

/**
 * Google Search Console and language links: the ownership file is served as it is (no language
 * redirect), and hreflang lists only the languages a page exists in.
 */
const site = getSiteUrl()
const PUBLIC = path.resolve(__dirname, '../../public')

/** The proxy's matcher as a regular expression (Next.js matches the whole path). */
const proxied = (pathname: string) => proxyConfig.matcher.some((m) => new RegExp(`^${m}$`).test(pathname))

describe('Google verification file', () => {
  it('a Google HTML file at the site root is not sent through the language redirect', () => {
    expect(proxied('/google0123456789abcdef.html')).toBe(false)
    expect(proxied('/robots.txt')).toBe(false)
    expect(proxied('/sitemap.xml')).toBe(false)
    // Pages still get their language prefix.
    expect(proxied('/about')).toBe(true)
    expect(proxied('/')).toBe(true)
  })

  it('each verification file in public/ is Google\'s original: one line naming its own file', () => {
    const files = readdirSync(PUBLIC).filter((f) => /^google[0-9a-f]+\.html$/i.test(f))
    // None yet: ownership verification waits for the owner's file from Search Console.
    for (const file of files) {
      const text = readFileSync(path.join(PUBLIC, file), 'utf8')
      // Compared, never printed (the token is not needed in test logs).
      expect(text.trim() === `google-site-verification: ${file}`, `${files.indexOf(file) + 1}. verification file`).toBe(true)
    }
  })
})

describe('hreflang', () => {
  const pathFor = (l: string) => `/${l}/news/x`

  it('uses the plain language codes kn and en', () => {
    expect(hreflangCodes).toEqual({ kn: 'kn', en: 'en' })
  })

  it('both languages: both listed, x-default is the Kannada page (where / leads)', () => {
    expect(languageAlternates(pathFor)).toEqual({
      kn: `${site}/kn/news/x`,
      en: `${site}/en/news/x`,
      'x-default': `${site}/kn/news/x`,
    })
  })

  it('one language only: no link to a missing translation; x-default is that page', () => {
    expect(languageAlternates(pathFor, ['en'])).toEqual({ en: `${site}/en/news/x`, 'x-default': `${site}/en/news/x` })
  })

  it('no language: no links at all', () => {
    expect(languageAlternates(pathFor, [])).toEqual({})
  })
})
