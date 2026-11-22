import type { Payload } from 'payload'

import {
  residentComplaintsTextsEn,
  residentComplaintsTextsKn,
  residentHistoryTextsEn,
  residentHistoryTextsKn,
  residentServicesNoticesEn,
  residentServicesNoticesKn,
  residentServicesTextsEn,
  residentServicesTextsKn,
} from '../../src/seed/residentServicesTexts'

/**
 * Fill EMPTY Resident Services texts in the LOCAL test database with the starting wording (what
 * `pnpm seed:local` does), so pages and notices have words to show. Existing texts are kept.
 */
export async function fillResidentServicesTexts(payload: Payload) {
  for (const [slug, locale, data] of [
    ['resident-services-texts', 'en', residentServicesTextsEn],
    ['resident-services-texts', 'kn', residentServicesTextsKn],
    ['resident-services-notices', 'en', residentServicesNoticesEn],
    ['resident-services-notices', 'kn', residentServicesNoticesKn],
    ['resident-complaints-texts', 'en', residentComplaintsTextsEn],
    ['resident-complaints-texts', 'kn', residentComplaintsTextsKn],
    ['resident-history-texts', 'en', residentHistoryTextsEn],
    ['resident-history-texts', 'kn', residentHistoryTextsKn],
  ] as const) {
    const current = (await payload.findGlobal({ slug, locale, fallbackLocale: false, depth: 0 })) as unknown as Record<
      string,
      Record<string, unknown> | undefined
    >
    const update: Record<string, Record<string, string>> = {}
    for (const [group, texts] of Object.entries(data)) {
      for (const [key, text] of Object.entries(texts)) if (!current[group]?.[key]) (update[group] ??= {})[key] = text
    }
    if (Object.keys(update).length) await payload.updateGlobal({ slug, locale, data: update as never })
  }
}
