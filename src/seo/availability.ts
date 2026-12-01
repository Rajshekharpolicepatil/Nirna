import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { locales, type Locale } from '@/i18n/config'

/** Development records with a localized `title` and a public page of their own. */
export type TitledCollection = 'development-projects' | 'meetings' | 'announcements'

/**
 * Languages each record has a title in, read with public access (published and visible only).
 * A record without a title in a language has no page there, so language links and the sitemap
 * leave that address out — the same rule as Places, Facilities and News (`getNamedLocales`).
 */
export async function titledLocales(collection: TitledCollection, ids: number[]): Promise<Map<number, Locale[]>> {
  const result = new Map<number, Locale[]>(ids.map((id) => [id, []]))
  if (!ids.length) return result
  const payload = await getPayload({ config })
  for (const locale of locales) {
    const { docs } = await payload.find({
      collection,
      where: { id: { in: ids } },
      locale,
      fallbackLocale: false,
      overrideAccess: false,
      user: null,
      depth: 0,
      pagination: false,
      select: { title: true },
    })
    for (const doc of docs) if (doc.title?.trim()) result.get(doc.id)?.push(locale)
  }
  return result
}

/** Languages one record has a title in (see `titledLocales`). */
export const titledLocalesOf = async (collection: TitledCollection, id: number) =>
  (await titledLocales(collection, [id])).get(id) ?? []
