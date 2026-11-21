import { describe, expect, it } from 'vitest'

import { safeLocalPath } from '@/utilities/safePath'

/** Phase 1, K3: preview and exit-preview links may only lead to pages of this site. */
describe('safeLocalPath', () => {
  it('keeps the site paths that previews use', () => {
    for (const p of ['/', '/kn', '/en', '/kn/places/temples/hanuman-temple', '/en/news/some-article', '/en/news?q=water', '/kn#top']) {
      expect(safeLocalPath(p), p).toBe(p)
    }
  })

  it('refuses other sites, however they are written', () => {
    const attempts = [
      'https://evil.example',
      'http://evil.example/en',
      '//evil.example',
      '//evil.example/en',
      '/\\evil.example', // a browser reads /\ as //
      '/%5Cevil.example', // encoded backslash
      '/%255Cevil.example', // encoded twice
      '/%25255Cevil.example', // encoded three times
      '/\t/evil.example', // tab
      '/%09/evil.example',
      '/%0a/evil.example',
      '/en/%2F%2Fevil.example',
      '/ /evil.example',
      'javascript:alert(1)',
      '/javascript:alert(1)',
      'evil.example',
      '',
      null,
      undefined,
    ]
    for (const p of attempts) expect(safeLocalPath(p), String(p)).toBeNull()
  })

  it('refuses paths outside the two language sections', () => {
    for (const p of ['/admin', '/api/users', '/next/preview', '/fr/about', '/english', '/kn-evil']) {
      expect(safeLocalPath(p), p).toBeNull()
    }
  })

  it('refuses malformed encoding and very long values', () => {
    expect(safeLocalPath('/en/%E0%A4%A')).toBeNull()
    expect(safeLocalPath(`/en/${'a'.repeat(3000)}`)).toBeNull()
  })
})
