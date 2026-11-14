import { describe, expect, it } from 'vitest'

import { HONEYPOT_FIELD, LIMITS, parseSuggestion } from '@/utilities/suggestion'

const NOW = 1_800_000_000_000

const form = (fields: Record<string, string>) => {
  const fd = new FormData()
  const base = {
    kind: 'new',
    section: 'temples',
    language: 'en',
    startedAt: String(NOW - 60_000),
    placeName: 'Some temple',
    details: 'It is near the main road.',
  }
  for (const [k, v] of Object.entries({ ...base, ...fields })) fd.set(k, v)
  return fd
}

describe('parseSuggestion', () => {
  it('accepts a normal suggestion and tidies the text', () => {
    const result = parseSuggestion(
      form({ placeName: '  Some   temple ', details: 'Line one\r\n\r\n\r\n\r\nLine two', pageUrl: '/en/places/temples' }),
      NOW,
    )
    expect(result).toEqual({
      ok: true,
      data: {
        kind: 'new',
        section: 'temples',
        language: 'en',
        placeName: 'Some temple',
        details: 'Line one\n\nLine two',
        location: undefined,
        submitterName: undefined,
        contact: undefined,
        pageUrl: '/en/places/temples',
      },
    })
  })

  it('treats a filled honeypot or an instant / stale form as a bot', () => {
    expect(parseSuggestion(form({ [HONEYPOT_FIELD]: 'http://spam' }), NOW)).toEqual({ ok: false, reason: 'bot' })
    expect(parseSuggestion(form({ startedAt: String(NOW - 500) }), NOW)).toEqual({ ok: false, reason: 'bot' })
    expect(parseSuggestion(form({ startedAt: String(NOW - LIMITS.maxFillMs - 1) }), NOW)).toEqual({
      ok: false,
      reason: 'bot',
    })
    expect(parseSuggestion(form({ startedAt: 'x' }), NOW)).toEqual({ ok: false, reason: 'bot' })
  })

  it('rejects missing, unknown or oversized fields', () => {
    expect(parseSuggestion(form({ placeName: ' ' }), NOW)).toEqual({ ok: false, reason: 'invalid' })
    expect(parseSuggestion(form({ section: 'admin' }), NOW)).toEqual({ ok: false, reason: 'invalid' })
    expect(parseSuggestion(form({ kind: 'delete' }), NOW)).toEqual({ ok: false, reason: 'invalid' })
    expect(parseSuggestion(form({ details: 'x'.repeat(LIMITS.details + 1) }), NOW)).toEqual({
      ok: false,
      reason: 'invalid',
    })
  })

  it('keeps only paths on this site as the page address', () => {
    const external = parseSuggestion(form({ pageUrl: 'https://evil.example' }), NOW)
    const protocolRelative = parseSuggestion(form({ pageUrl: '//evil.example' }), NOW)
    expect(external.ok && external.data.pageUrl).toBeUndefined()
    expect(protocolRelative.ok && protocolRelative.data.pageUrl).toBeUndefined()
  })
})
