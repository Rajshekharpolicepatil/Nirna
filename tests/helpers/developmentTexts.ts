import type { Payload } from 'payload'

import { developmentTextsEn, developmentTextsKn } from '../../src/seed/developmentTexts'
import { announcementTextsEn, announcementTextsKn } from '../../src/seed/announcementTexts'
import { dashboardTextsEn, dashboardTextsKn } from '../../src/seed/dashboardTexts'
import { meetingTextsEn, meetingTextsKn } from '../../src/seed/meetingTexts'

/**
 * Fill EMPTY Development Texts in the local test database (what `pnpm seed:local` does), so pages
 * have words to show. Existing texts are kept.
 */
export async function fillDevelopmentTexts(payload: Payload) {
  for (const [slug, locale, data] of [
    ['development-texts', 'en', developmentTextsEn],
    ['development-texts', 'kn', developmentTextsKn],
    ['meeting-texts', 'en', meetingTextsEn],
    ['meeting-texts', 'kn', meetingTextsKn],
    ['announcement-texts', 'en', announcementTextsEn],
    ['announcement-texts', 'kn', announcementTextsKn],
    ['dashboard-texts', 'en', dashboardTextsEn],
    ['dashboard-texts', 'kn', dashboardTextsKn],
  ] as const) {
    const current = (await payload.findGlobal({ slug, locale, fallbackLocale: false, depth: 0 })) as unknown as Record<string, Record<string, unknown> | undefined>
    const update: Record<string, Record<string, string>> = {}
    for (const [group, texts] of Object.entries(data)) {
      for (const [key, text] of Object.entries(texts)) if (!current[group]?.[key]) (update[group] ??= {})[key] = text
    }
    if (Object.keys(update).length) await payload.updateGlobal({ slug, locale, data: update as never })
  }
}
