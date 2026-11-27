import type { Payload } from 'payload'

import { developmentTextsEn, developmentTextsKn } from '../../src/seed/developmentTexts'

/**
 * Fill EMPTY Development Texts in the local test database (what `pnpm seed:local` does), so pages
 * have words to show. Existing texts are kept.
 */
export async function fillDevelopmentTexts(payload: Payload) {
  for (const [locale, data] of [
    ['en', developmentTextsEn],
    ['kn', developmentTextsKn],
  ] as const) {
    const current = (await payload.findGlobal({ slug: 'development-texts', locale, fallbackLocale: false, depth: 0 })) as unknown as Record<string, Record<string, unknown> | undefined>
    const update: Record<string, Record<string, string>> = {}
    for (const [group, texts] of Object.entries(data)) {
      for (const [key, text] of Object.entries(texts)) if (!current[group]?.[key]) (update[group] ??= {})[key] = text
    }
    if (Object.keys(update).length) await payload.updateGlobal({ slug: 'development-texts', locale, data: update as never })
  }
}
