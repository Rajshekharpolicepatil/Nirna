import type { Payload, PayloadRequest } from 'payload'

/**
 * December 2026 — event pages (/events/<slug>). Content part of migration
 * 20261215_event_page; the seed uses EVENT_PAGE_LABELS too, so a fresh site matches.
 *
 * Fills the "Event page" words of every Upcoming events box on the Village Updates page, in both
 * languages. Only empty fields are filled (anything an editor typed is left as it is) and running
 * it twice changes nothing. `revert` clears only words that still match these. New Kannada wording
 * is a first draft for editorial review.
 */
type Locale = 'en' | 'kn'
type Log = (line: string) => void
type Block = Record<string, unknown> & { blockType: string }

export const EVENT_PAGE_LABELS = {
  whenLabel: { en: 'When', kn: 'ದಿನಾಂಕ ಮತ್ತು ಸಮಯ' },
  whereLabel: { en: 'Where', kn: 'ಸ್ಥಳ' },
  placeLinkLabel: { en: 'View the place', kn: 'ಸ್ಥಳದ ವಿವರಗಳನ್ನು ನೋಡಿ' },
  galleryHeading: { en: 'Photos', kn: 'ಫೋಟೋಗಳು' },
  endedNotice: { en: 'This event has ended.', kn: 'ಈ ಕಾರ್ಯಕ್ರಮ ಮುಗಿದಿದೆ.' },
  backLabel: { en: 'Back to Village Updates', kn: 'ಗ್ರಾಮದ ಸುದ್ದಿಗೆ ಹಿಂತಿರುಗಿ' },
} as const satisfies Record<string, Record<Locale, string>>

const PAGE = 'news'
const LOCALES: Locale[] = ['en', 'kn']
const opts = (req?: PayloadRequest) =>
  ({ depth: 0, context: { disableRevalidate: true }, overrideAccess: true, ...(req && { req }) }) as const
const blank = (v: unknown) => String(v ?? '').trim() === ''

async function edit(payload: Payload, log: Log, req: PayloadRequest | undefined, direction: 'apply' | 'revert') {
  const found = await payload.find({
    collection: 'pages',
    where: { slug: { equals: PAGE } },
    limit: 1,
    draft: true,
    locale: 'en',
    ...opts(req),
  })
  const page = found.docs[0]
  if (!page) {
    log(`• page "${PAGE}" not found — skipped`)
    return
  }
  for (const locale of LOCALES) {
    const doc = (await payload.findByID({
      collection: 'pages',
      id: page.id,
      locale,
      fallbackLocale: false,
      draft: true,
      ...opts(req),
    })) as unknown as { layout?: Block[] }
    const layout = doc.layout ?? []
    let changed = 0
    for (const block of layout.filter((b) => b.blockType === 'upcomingEvents')) {
      const detail = { ...((block.detail as Record<string, unknown> | null) ?? {}) }
      for (const [field, words] of Object.entries(EVENT_PAGE_LABELS)) {
        if (direction === 'apply' && blank(detail[field])) {
          detail[field] = words[locale]
          changed++
        } else if (direction === 'revert' && String(detail[field] ?? '').trim() === words[locale]) {
          detail[field] = null
          changed++
        }
      }
      block.detail = detail
    }
    if (changed) {
      await payload.update({ collection: 'pages', id: page.id, locale, data: { layout } as never, ...opts(req) })
      log(`✓ ${PAGE} (${locale}): ${changed} event-page word(s) ${direction === 'apply' ? 'filled' : 'cleared'}`)
    } else {
      log(`• ${PAGE} (${locale}): nothing to change`)
    }
  }
}

export const applyEventPage = (payload: Payload, { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {}) =>
  edit(payload, log, req, 'apply')

export const revertEventPage = (payload: Payload, { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {}) =>
  edit(payload, log, req, 'revert')
