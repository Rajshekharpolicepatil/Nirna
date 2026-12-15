import type { Payload } from 'payload'

import type { Locale } from '@/i18n/config'

/**
 * Public-page fixes, milestone of December 2026 — the CONTENT part (the code part is in the same
 * commit). Each edit changes ONE field and only while it still holds the original seeded text, so
 * anything an editor has already changed is left alone. Pages with unpublished changes are
 * skipped (a draft is never published by this script). Safe to run more than once.
 *
 * Run: `pnpm content:public-fixes` (whatever database the app is connected to) — first on Preview
 * or local, then on production only with the owner's approval. `CONTENT_DRY_RUN=1 pnpm content:public-fixes`
 * lists every change with its old and new value and writes nothing.
 * New Kannada wording is a first draft for editorial review.
 */
type Pair = Record<Locale, { from: string; to: string }>
type PageEdit = { page: string; block: string; field: string; texts: Pair }

const both = (enFrom: string, enTo: string, knFrom: string, knTo: string): Pair => ({
  en: { from: enFrom, to: enTo },
  kn: { from: knFrom, to: knTo },
})

export const PAGE_EDITS: PageEdit[] = [
  // A. The homepage no longer says the resident services are "coming soon".
  {
    page: 'home',
    block: 'residentServices',
    field: 'text',
    texts: both(
      'Create a free resident account to receive Panchayat notices and emergency alerts in Kannada or English. Complaints, feedback and project suggestions will open here soon.',
      'Use your free resident account to submit complaints, share feedback with the Panchayat, suggest projects, receive notices and emergency alerts, and track your submissions.',
      'ಪಂಚಾಯಿತಿ ಸೂಚನೆಗಳು ಮತ್ತು ತುರ್ತು ಎಚ್ಚರಿಕೆಗಳನ್ನು ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಪಡೆಯಲು ಉಚಿತ ನಿವಾಸಿ ಖಾತೆ ತೆರೆಯಿರಿ. ದೂರುಗಳು, ಅಭಿಪ್ರಾಯಗಳು ಮತ್ತು ಯೋಜನಾ ಸಲಹೆಗಳು ಶೀಘ್ರದಲ್ಲೇ ಇಲ್ಲಿ ಆರಂಭವಾಗುತ್ತವೆ.',
      'ನಿಮ್ಮ ಉಚಿತ ನಿವಾಸಿ ಖಾತೆಯ ಮೂಲಕ ದೂರು ಸಲ್ಲಿಸಿ, ಪಂಚಾಯಿತಿಗೆ ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ, ಯೋಜನೆಗಳನ್ನು ಸೂಚಿಸಿ, ಸೂಚನೆಗಳು ಮತ್ತು ತುರ್ತು ಎಚ್ಚರಿಕೆಗಳನ್ನು ಪಡೆಯಿರಿ ಹಾಗೂ ನಿಮ್ಮ ಸಲ್ಲಿಕೆಗಳ ಸ್ಥಿತಿಯನ್ನು ನೋಡಿ.',
    ),
  },
  // C/D. The homepage map count: markers shown on the map in this language (not "verified" —
  // that word is used for checked place details).
  {
    page: 'home',
    block: 'mapPreview',
    field: 'availableText',
    texts: both('{count} verified locations', '{count} locations on the map', '{count} ಪರಿಶೀಲಿಸಿದ ಸ್ಥಳಗಳು', 'ನಕ್ಷೆಯಲ್ಲಿ {count} ಸ್ಥಳಗಳು'),
  },
  // E. The Temples page lists churches and masjids too.
  {
    page: 'temples',
    block: 'pageHero',
    field: 'title',
    texts: both('Temples of Nirna', 'Temples and Religious Places', 'ನಿರ್ಣಾದ ದೇವಾಲಯಗಳು', 'ದೇವಾಲಯಗಳು ಮತ್ತು ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು'),
  },
  {
    page: 'temples',
    block: 'pageHero',
    field: 'subtitle',
    texts: both(
      "A journey through our village's spiritual heritage and tradition.",
      "Temples, churches and masjids: our village's places of worship and their traditions.",
      'ನಮ್ಮ ಗ್ರಾಮದ ಆಧ್ಯಾತ್ಮಿಕ ಪರಂಪರೆ ಮತ್ತು ಸಂಪ್ರದಾಯದ ಮೂಲಕ ಒಂದು ಪಯಣ.',
      'ದೇವಾಲಯಗಳು, ಚರ್ಚ್‌ಗಳು ಮತ್ತು ಮಸೀದಿಗಳು: ನಮ್ಮ ಗ್ರಾಮದ ಪೂಜಾ ಸ್ಥಳಗಳು ಮತ್ತು ಅವುಗಳ ಸಂಪ್ರದಾಯಗಳು.',
    ),
  },
  {
    page: 'temples',
    block: 'pageHero',
    field: 'breadcrumbLabel',
    texts: both('Temples', 'Religious Places', 'ದೇವಾಲಯಗಳು', 'ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು'),
  },
  {
    page: 'temples',
    block: 'categoryIntro',
    field: 'heading',
    texts: both('Our Temples', 'Our Places of Worship', 'ನಮ್ಮ ದೇವಾಲಯಗಳು', 'ನಮ್ಮ ಪೂಜಾ ಸ್ಥಳಗಳು'),
  },
  {
    page: 'temples',
    block: 'categoryIntro',
    field: 'text',
    texts: both(
      'Temples are at the heart of life in Nirna, bringing the community together for worship, festivals and celebrations.',
      'Temples, churches and masjids are at the heart of life in Nirna, bringing people together for worship, festivals and celebrations.',
      'ದೇವಾಲಯಗಳು ನಿರ್ಣಾದ ಜೀವನದ ಕೇಂದ್ರವಾಗಿವೆ. ಪೂಜೆ, ಹಬ್ಬಗಳು ಮತ್ತು ಆಚರಣೆಗಳಿಗಾಗಿ ಅವು ಸಮುದಾಯವನ್ನು ಒಂದುಗೂಡಿಸುತ್ತವೆ.',
      'ದೇವಾಲಯಗಳು, ಚರ್ಚ್‌ಗಳು ಮತ್ತು ಮಸೀದಿಗಳು ನಿರ್ಣಾದ ಜೀವನದ ಕೇಂದ್ರವಾಗಿವೆ. ಪೂಜೆ, ಹಬ್ಬಗಳು ಮತ್ತು ಆಚರಣೆಗಳಿಗಾಗಿ ಅವು ಜನರನ್ನು ಒಂದುಗೂಡಿಸುತ್ತವೆ.',
    ),
  },
  { page: 'temples', block: 'placeDirectory', field: 'heading', texts: both('Explore Temples', 'Explore Religious Places', 'ದೇವಾಲಯಗಳನ್ನು ಅನ್ವೇಷಿಸಿ', 'ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳನ್ನು ಅನ್ವೇಷಿಸಿ') },
  { page: 'temples', block: 'placeDirectory', field: 'allLabel', texts: both('All Temples', 'All Religious Places', 'ಎಲ್ಲಾ ದೇವಾಲಯಗಳು', 'ಎಲ್ಲಾ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು') },
  { page: 'temples', block: 'placeDirectory', field: 'majorLabel', texts: both('Major Temples', 'Major Places', 'ಪ್ರಮುಖ ದೇವಾಲಯಗಳು', 'ಪ್ರಮುಖ ಸ್ಥಳಗಳು') },
  { page: 'temples', block: 'placeDirectory', field: 'otherLabel', texts: both('Other Temples', 'Other Places', 'ಇತರ ದೇವಾಲಯಗಳು', 'ಇತರ ಸ್ಥಳಗಳು') },
  {
    page: 'temples',
    block: 'placeDirectory',
    field: 'searchPlaceholder',
    texts: both('Search temples…', 'Search temples, churches, masjids…', 'ದೇವಾಲಯಗಳನ್ನು ಹುಡುಕಿ…', 'ದೇವಾಲಯ, ಚರ್ಚ್, ಮಸೀದಿ ಹುಡುಕಿ…'),
  },
  {
    page: 'temples',
    block: 'placeDirectory',
    field: 'emptyText',
    texts: both(
      'Temples will be listed here once they are added.',
      'Religious places will be listed here once they are added.',
      'ದೇವಾಲಯಗಳನ್ನು ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು.',
      'ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳನ್ನು ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು.',
    ),
  },
  {
    page: 'temples',
    block: 'placeDirectory',
    field: 'noResultsText',
    texts: both('No temples match your search.', 'No religious places match your search.', 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ದೇವಾಲಯಗಳಿಲ್ಲ.', 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳಿಲ್ಲ.'),
  },
  {
    page: 'temples',
    block: 'categoryMap',
    field: 'heading',
    texts: both('Temples on the Village Map', 'Religious Places on the Village Map', 'ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿ ದೇವಾಲಯಗಳು', 'ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು'),
  },
  {
    page: 'temples',
    block: 'categoryMap',
    field: 'emptyText',
    texts: both(
      'Temple locations will appear on the map once verified.',
      'Locations of religious places will appear on the map once verified.',
      'ಪರಿಶೀಲನೆಯ ನಂತರ ದೇವಾಲಯಗಳ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
      'ಪರಿಶೀಲನೆಯ ನಂತರ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    ),
  },
  { page: 'temples', block: 'suggestBox', field: 'heading', texts: both('Suggest a Temple', 'Suggest a Religious Place', 'ದೇವಾಲಯವನ್ನು ಸೂಚಿಸಿ', 'ಧಾರ್ಮಿಕ ಸ್ಥಳವನ್ನು ಸೂಚಿಸಿ') },
  { page: 'temples', block: 'suggestBox', field: 'openLabel', texts: both('Suggest a Temple', 'Suggest a Religious Place', 'ದೇವಾಲಯವನ್ನು ಸೂಚಿಸಿ', 'ಧಾರ್ಮಿಕ ಸ್ಥಳವನ್ನು ಸೂಚಿಸಿ') },
  {
    page: 'temples',
    block: 'suggestBox',
    field: 'text',
    texts: both(
      'Is a temple missing, or is some information wrong? Let us know.',
      'Is a temple, church or masjid missing, or is some information wrong? Let us know.',
      'ಪಟ್ಟಿಯಲ್ಲಿ ಯಾವುದಾದರೂ ದೇವಾಲಯ ಇಲ್ಲವೇ ಅಥವಾ ಮಾಹಿತಿ ತಪ್ಪಾಗಿದೆಯೇ? ನಮಗೆ ತಿಳಿಸಿ.',
      'ಪಟ್ಟಿಯಲ್ಲಿ ಯಾವುದಾದರೂ ದೇವಾಲಯ, ಚರ್ಚ್ ಅಥವಾ ಮಸೀದಿ ಇಲ್ಲವೇ ಅಥವಾ ಮಾಹಿತಿ ತಪ್ಪಾಗಿದೆಯೇ? ನಮಗೆ ತಿಳಿಸಿ.',
    ),
  },
  // B. Education and Facilities: complete profiles (Facility records) are listed here; the schools
  // and the bus stop are mapped Places for now (owner decision, 30 Nov 2026), so say where they are.
  {
    page: 'education',
    block: 'placeDirectory',
    field: 'emptyText',
    texts: both(
      'Schools and the college will be listed here once their details are verified and added.',
      'Full profiles of schools and the college will be listed here once their details are verified and added. The schools already on the village map are shown in the map below and under Places.',
      'ಶಾಲೆಗಳು ಮತ್ತು ಕಾಲೇಜಿನ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು.',
      'ಶಾಲೆಗಳು ಮತ್ತು ಕಾಲೇಜಿನ ಪೂರ್ಣ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು. ಈಗಾಗಲೇ ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿರುವ ಶಾಲೆಗಳು ಕೆಳಗಿನ ನಕ್ಷೆಯಲ್ಲಿ ಮತ್ತು ಸ್ಥಳಗಳು ವಿಭಾಗದಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    ),
  },
  {
    page: 'facilities',
    block: 'placeDirectory',
    field: 'emptyText',
    texts: both(
      'Facilities will be listed here once their details are verified and added.',
      'Full profiles of facilities will be listed here once their details are verified and added. Places already on the village map, such as the bus stop, are shown in the map below and under Places.',
      'ಸೌಲಭ್ಯಗಳ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು.',
      'ಸೌಲಭ್ಯಗಳ ಪೂರ್ಣ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು. ಬಸ್ ನಿಲ್ದಾಣದಂತಹ ಈಗಾಗಲೇ ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿರುವ ಸ್ಥಳಗಳು ಕೆಳಗಿನ ನಕ್ಷೆಯಲ್ಲಿ ಮತ್ತು ಸ್ಥಳಗಳು ವಿಭಾಗದಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    ),
  },
  // F. The Village Development introduction describes what is live and when records appear.
  {
    page: 'development',
    block: 'pageHero',
    field: 'subtitle',
    texts: both(
      'Development works, Panchayat finances and Gram Sabha information will be shown here once the Panchayat has checked and published them.',
      'Development projects, Panchayat finances, Gram Sabha meetings and announcements. Records appear here once the Panchayat publishes them; financial figures count only entries approved by the administrator.',
      'ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು, ಪಂಚಾಯಿತಿ ಹಣಕಾಸು ಮತ್ತು ಗ್ರಾಮ ಸಭೆಯ ಮಾಹಿತಿಯನ್ನು ಪಂಚಾಯಿತಿ ಪರಿಶೀಲಿಸಿ ಪ್ರಕಟಿಸಿದ ನಂತರ ಇಲ್ಲಿ ತೋರಿಸಲಾಗುವುದು.',
      'ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು, ಪಂಚಾಯಿತಿ ಹಣಕಾಸು, ಗ್ರಾಮ ಸಭೆಗಳು ಮತ್ತು ಪ್ರಕಟಣೆಗಳು. ಪಂಚಾಯಿತಿ ಪ್ರಕಟಿಸಿದ ನಂತರ ದಾಖಲೆಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ; ಆಡಳಿತಾಧಿಕಾರಿ ಅನುಮೋದಿಸಿದ ಹಣಕಾಸು ದಾಖಲೆಗಳನ್ನು ಮಾತ್ರ ಅಂಕಿ-ಅಂಶಗಳಲ್ಲಿ ಎಣಿಸಲಾಗುತ್ತದೆ.',
    ),
  },
  // C. The news portal can point to the other language's news when this one has none.
  {
    page: 'news',
    block: 'newsPortal',
    field: 'otherLanguageText',
    texts: both('', 'News is available in Kannada.', '', 'ಸದ್ಯಕ್ಕೆ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಸುದ್ದಿಗಳು ಲಭ್ಯವಿವೆ.'),
  },
  {
    page: 'news',
    block: 'newsPortal',
    field: 'otherLanguageLink',
    texts: both('', 'Read the news in Kannada', '', 'ಇಂಗ್ಲಿಷ್ ಸುದ್ದಿ ಓದಿ'),
  },
]

/** A. Homepage service cards: open, and linked to their resident page (matched by English title). */
export const HOME_CARD_LINKS: Record<string, 'complaints' | 'feedback' | 'notifications'> = {
  'Notices and alerts': 'notifications',
  Complaints: 'complaints',
  'Feedback and ideas': 'feedback',
}

/**
 * E. The Temples page directory lists every place of worship (its map group and its detail address
 * /places/temples/<slug> already cover temple, church and masjid).
 */
export const WORSHIP_CATEGORIES = ['temple', 'church', 'masjid'] as const

/** E. Header submenu label for /places/temples. */
export const MENU_EDIT: Pair = {
  en: { from: 'Temples', to: 'Temples & Religious Places' },
  kn: { from: 'ದೇವಾಲಯಗಳು', to: 'ದೇವಾಲಯಗಳು ಮತ್ತು ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು' },
}

/** E. Data: places entered with the wrong category (owner decision, 30 Nov 2026). */
export const CATEGORY_FIXES = [{ name: 'Methodist Church', from: 'temple', to: 'church' }] as const

type Block = Record<string, unknown> & { blockType: string; id?: string }
type Log = (line: string) => void
const same = (a: unknown, b: string) => (typeof a === 'string' ? a.trim() : a == null ? '' : a) === b.trim()

/** One field changed (or, in a dry run, that would be changed), with its old and new value. */
export type Change = { where: string; locale?: Locale; from: unknown; to: unknown }

/**
 * Apply every edit; returns the changes (each with its previous value, for the record and for
 * undoing by hand). With `dryRun`, nothing is written: the same list says what WOULD change.
 */
export async function applyPublicFixes(payload: Payload, log: Log = console.log, { dryRun = false }: { dryRun?: boolean } = {}) {
  const context = { disableRevalidate: true }
  const changes: Change[] = []
  const note = (c: Change) => {
    changes.push(c)
    log(`  ${dryRun ? 'would change' : 'change'} ${c.where}${c.locale ? ` (${c.locale})` : ''}: ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`)
  }
  let changed = 0
  const pages = [...new Set(PAGE_EDITS.map((e) => e.page))]
  for (const slug of pages) {
    const found = await payload.find({ collection: 'pages', where: { slug: { equals: slug } }, limit: 1, depth: 0, draft: true, locale: 'en' })
    const page = found.docs[0]
    if (!page) {
      log(`• page "${slug}" not found — skipped`)
      continue
    }
    if (page._status === 'draft') {
      log(`• page "${slug}" has unpublished changes — skipped (edit it in the admin)`)
      continue
    }
    for (const locale of ['en', 'kn'] as const) {
      const doc = await payload.findByID({ collection: 'pages', id: page.id, depth: 0, locale, fallbackLocale: false })
      const layout = (doc.layout ?? []) as Block[]
      let edits = 0
      for (const edit of PAGE_EDITS.filter((e) => e.page === slug)) {
        const { from, to } = edit.texts[locale]
        for (const block of layout.filter((b) => b.blockType === edit.block)) {
          if (same(block[edit.field], to)) continue // already done
          if (!same(block[edit.field], from)) {
            log(`• ${slug} › ${edit.block}.${edit.field} (${locale}) was edited by someone — left as it is`)
            continue
          }
          note({ where: `${slug} › ${edit.block}.${edit.field}`, locale, from: block[edit.field] ?? '', to })
          block[edit.field] = to
          edits++
        }
      }
      // E. Temples directory: also churches and masjids (only when it still lists temples alone).
      if (slug === 'temples' && locale === 'en') {
        for (const block of layout.filter((b) => b.blockType === 'placeDirectory')) {
          if (JSON.stringify(block.categories) !== JSON.stringify(['temple'])) continue
          note({ where: `${slug} › placeDirectory.categories`, from: block.categories, to: [...WORSHIP_CATEGORIES] })
          block.categories = [...WORSHIP_CATEGORIES]
          edits++
        }
      }
      // A. Homepage service cards (the "service" and "comingSoon" values are shared by both languages).
      if (slug === 'home' && locale === 'en') {
        for (const block of layout.filter((b) => b.blockType === 'residentServices')) {
          for (const item of (block.items ?? []) as Record<string, unknown>[]) {
            const service = HOME_CARD_LINKS[String(item.title ?? '').trim()]
            if (!service || (item.service === service && item.comingSoon === false)) continue
            note({ where: `home › residentServices card "${item.title}"`, from: { service: item.service ?? null, comingSoon: item.comingSoon ?? false }, to: { service, comingSoon: false } })
            Object.assign(item, { service, comingSoon: false })
            edits++
          }
        }
      }
      if (edits) {
        if (!dryRun) await payload.update({ collection: 'pages', id: page.id, locale, depth: 0, context, data: { layout } as never })
        log(`${dryRun ? '○' : '✓'} ${slug} (${locale}): ${edits} change(s)`)
        changed += edits
      }
    }
  }

  // E. Header submenu label.
  for (const locale of ['en', 'kn'] as const) {
    const header = await payload.findGlobal({ slug: 'header', locale, depth: 0, fallbackLocale: false })
    const items = (header.navItems ?? []) as { children?: { link?: { url?: string; label?: string } }[] }[]
    let edits = 0
    for (const item of items) {
      for (const child of item.children ?? []) {
        if (child.link?.url !== '/places/temples' || same(child.link.label, MENU_EDIT[locale].to)) continue
        if (!same(child.link.label, MENU_EDIT[locale].from)) {
          log(`• menu label for /places/temples (${locale}) was edited by someone — left as it is`)
          continue
        }
        note({ where: 'header › menu /places/temples label', locale, from: child.link.label, to: MENU_EDIT[locale].to })
        child.link.label = MENU_EDIT[locale].to
        edits++
      }
    }
    if (edits) {
      if (!dryRun) await payload.updateGlobal({ slug: 'header', locale, depth: 0, context, data: { navItems: items } as never })
      log(`${dryRun ? '○' : '✓'} header menu (${locale}): ${edits} change(s)`)
      changed += edits
    }
  }

  // E. Category corrections (only when the record still has the wrong category).
  for (const fix of CATEGORY_FIXES) {
    const found = await payload.find({ collection: 'places', where: { and: [{ name: { like: fix.name } }, { category: { equals: fix.from } }] }, locale: 'en', depth: 0, limit: 2, draft: true })
    if (found.docs.length !== 1) {
      log(`• place "${fix.name}" with category "${fix.from}": ${found.docs.length} found — left as it is`)
      continue
    }
    const place = found.docs[0]!
    // `like` matches the words anywhere; make sure it is really this place (spaces aside).
    if (String(place.name ?? '').trim() !== fix.name) {
      log(`• place "${place.name}" is not exactly "${fix.name}" — left as it is`)
      continue
    }
    if (place._status === 'draft') {
      log(`• place "${fix.name}" has unpublished changes — skipped`)
      continue
    }
    // Saved in English: the category is shared by both languages, and this place may have no
    // Kannada name yet (a save without a language would check the Kannada one).
    note({ where: `place #${place.id} "${fix.name}" › category`, from: fix.from, to: fix.to })
    if (!dryRun) await payload.update({ collection: 'places', id: place.id, locale: 'en', depth: 0, context, data: { category: fix.to } as never })
    log(`${dryRun ? '○' : '✓'} place "${fix.name}": category ${fix.from} → ${fix.to}`)
    changed++
  }
  log(dryRun ? `Dry run: ${changes.length} change(s) would be made; nothing was written.` : changed ? `Done: ${changed} change(s).` : 'Done: nothing to change.')
  return changes
}
