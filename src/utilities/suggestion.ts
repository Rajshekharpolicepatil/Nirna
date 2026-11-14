import type { SubmissionSection } from '@/collections/ContentSubmissions'

/** What the form shows after sending. Codes only; the wording comes from the CMS. */
export type SuggestState = { status: 'idle' | 'ok' | 'invalid' | 'rate' | 'error' }

export const SECTIONS: readonly SubmissionSection[] = [
  'temples',
  'education',
  'healthcare',
  'facilities',
  'other',
]

/**
 * Name of the hidden bot-trap field. Deliberately meaningless so browsers and password managers
 * never autofill it (a common name like "website" can be autofilled, dropping real suggestions).
 */
export const HONEYPOT_FIELD = 'nirna_hp_7c2'

export const LIMITS = {
  placeName: 120,
  location: 200,
  details: 2000,
  submitterName: 80,
  contact: 120,
  pageUrl: 300,
  /** Forms sent faster than this after opening are treated as bots. */
  minFillMs: 3000,
  /** …and forms older than this as stale / replayed. */
  maxFillMs: 24 * 60 * 60 * 1000,
} as const

export type Suggestion = {
  kind: 'new' | 'correction'
  section: SubmissionSection
  language: 'kn' | 'en'
  placeName: string
  location?: string
  details: string
  submitterName?: string
  contact?: string
  pageUrl?: string
}

/** Trim, drop control characters, collapse runs of blank lines. */
const clean = (value: FormDataEntryValue | null, max: number, multiline = false) => {
  if (typeof value !== 'string') return ''
  let text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
  text = multiline ? text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n') : text.replace(/\s+/g, ' ')
  text = text.trim()
  return text.length > max ? '' : text
}

const tooLong = (value: FormDataEntryValue | null, max: number) =>
  typeof value === 'string' && value.trim().length > max

/**
 * Checks a submitted suggestion form (pure, unit-tested). `bot` = honeypot filled or the form
 * was sent implausibly fast / late; the caller then pretends success and stores nothing.
 */
export function parseSuggestion(
  form: FormData,
  now: number,
): { ok: true; data: Suggestion } | { ok: false; reason: 'invalid' | 'bot' } {
  const trap = form.get(HONEYPOT_FIELD)
  if (typeof trap === 'string' && trap.trim()) {
    return { ok: false, reason: 'bot' }
  }
  const started = Number(form.get('startedAt'))
  if (!Number.isFinite(started) || now - started < LIMITS.minFillMs || now - started > LIMITS.maxFillMs) {
    return { ok: false, reason: 'bot' }
  }

  const fields = [
    ['placeName', LIMITS.placeName],
    ['location', LIMITS.location],
    ['details', LIMITS.details],
    ['submitterName', LIMITS.submitterName],
    ['contact', LIMITS.contact],
  ] as const
  if (fields.some(([name, max]) => tooLong(form.get(name), max))) {
    return { ok: false, reason: 'invalid' }
  }

  const section = form.get('section')
  const kind = form.get('kind')
  const language = form.get('language')
  const placeName = clean(form.get('placeName'), LIMITS.placeName)
  const details = clean(form.get('details'), LIMITS.details, true)
  if (
    !SECTIONS.includes(section as SubmissionSection) ||
    (kind !== 'new' && kind !== 'correction') ||
    placeName.length < 2 ||
    details.length < 5
  ) {
    return { ok: false, reason: 'invalid' }
  }

  const page = clean(form.get('pageUrl'), LIMITS.pageUrl)
  return {
    ok: true,
    data: {
      kind,
      section: section as SubmissionSection,
      language: language === 'en' ? 'en' : 'kn',
      placeName,
      details,
      location: clean(form.get('location'), LIMITS.location) || undefined,
      submitterName: clean(form.get('submitterName'), LIMITS.submitterName) || undefined,
      contact: clean(form.get('contact'), LIMITS.contact) || undefined,
      // Only a path on this site (never an outside link).
      pageUrl: page.startsWith('/') && !page.startsWith('//') ? page : undefined,
    },
  }
}
