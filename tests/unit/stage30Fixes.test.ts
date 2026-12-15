import { describe, expect, it } from 'vitest'

import { toSlug } from '@/fields'
import { reachable } from '@/utilities/routes'
import { transliterateKannada } from '@/utilities/transliterate'

/** Phase 3, Stage 3.0 — slug from Kannada (B1) and menu links that would 404 (B4). */
const slug = (kn: string) => toSlug(transliterateKannada(kn))

describe('Kannada names become readable web addresses (B1)', () => {
  it('spells Kannada in plain Latin letters', () => {
    expect(slug('ಹನುಮಾನ್ ದೇವಸ್ಥಾನ')).toBe('hanuman-devasthana')
    expect(slug('ಬಸವೇಶ್ವರ ದೇವಸ್ಥಾನ')).toBe('basaveshvara-devasthana')
    expect(slug('ಸರ್ಕಾರಿ ಶಾಲೆ')).toBe('sarkari-shale')
    expect(slug('ನಿರ್ಣಾ ಗ್ರಾಮ ಪಂಚಾಯಿತಿ')).toBe('nirna-grama-panchayiti')
    expect(slug('ಸಂಸ್ಕೃತಿ ಕೇಂದ್ರ')).toBe('samskruti-kendra')
    expect(slug('ಕೆರೆ ೨೦೨೬')).toBe('kere-2026')
  })
  it('keeps Latin letters and digits, and gives only address-safe characters', () => {
    expect(slug('Ward 3 ರಸ್ತೆ')).toBe('ward-3-raste')
    for (const name of ['ಶ್ರೀ ಮಲ್ಲಮ್ಮ', 'ಕ್ಷೇತ್ರ', 'ಅಂಗನವಾಡಿ ಕೇಂದ್ರ']) expect(slug(name)).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  })
})

describe('menu and footer links only where a page exists (B4)', () => {
  const pages = new Set(['home', 'about', 'map', 'development', 'places', 'temples', 'news'])
  it('keeps the site’s own routes, redirects and published CMS pages', () => {
    for (const href of ['/en', '/kn/news', '/en/places', '/en/places/temples', '/kn/education', '/en/resident/complaints', '/en/services', '/kn/complaints', '/en/about', '/kn/map', '/en/development'])
      expect(reachable(href, pages), href).toBe(true)
  })
  it('hides one-part addresses with no published page (until the page is published)', () => {
    for (const href of ['/en/contact', '/kn/privacy', '/en/terms', '/kn/disclaimer']) expect(reachable(href, pages), href).toBe(false)
    expect(reachable('/en/contact', new Set([...pages, 'contact']))).toBe(true)
  })
  it('never hides outside links, anchors or deeper addresses', () => {
    for (const href of ['https://example.org', 'mailto:office@example.org', '#top', '/en/news/some-article']) expect(reachable(href, pages), href).toBe(true)
  })
})
