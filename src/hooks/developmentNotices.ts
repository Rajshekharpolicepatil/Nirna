import type { CollectionAfterChangeHook } from 'payload'

import { fill } from '@/email/layout'
import type { Locale } from '@/i18n/config'
import { projectPath } from '@/lib/development/paths'
import { projectReference } from '@/lib/development/projects'
import { notifyResident } from '@/lib/notifications/notifyResident'
import { developmentTextsEn } from '@/seed/developmentTexts'

type Group = Record<string, string | null | undefined>

/**
 * Decision D10: when a PUBLISHED development project that staff linked to residents' project
 * suggestions becomes Approved or Completed, each of those residents gets one website notice
 * (their "Project suggestion" topic choice applies; never sent twice). Suggestions themselves are
 * never shown publicly.
 */
export const notifyLinkedSuggesters: CollectionAfterChangeHook = async ({ doc, req }) => {
  const event = doc.status === 'approved' ? 'projectApproved' : doc.status === 'completed' ? 'projectCompleted' : null
  if (!event || doc._status !== 'published') return doc
  const links = ((doc.linkedSuggestions ?? []) as unknown[]).map((v) => (typeof v === 'object' && v ? (v as { id: number }).id : (v as number)))
  if (!links.length) return doc
  const submissions = await req.payload.find({
    collection: 'resident-submissions',
    where: { id: { in: links } },
    select: { resident: true },
    depth: 0,
    limit: links.length,
    overrideAccess: true,
    req,
  })
  // Wording without the request (each read would switch the shared request's language).
  const wording = async (locale: Locale) =>
    ((await req.payload.findGlobal({ slug: 'development-texts', locale, fallbackLocale: false, depth: 0 }).catch(() => null)) as { notices?: Group } | null)?.notices ?? {}
  const [kn, en] = await Promise.all([wording('kn'), wording('en')])
  const reference = projectReference(doc.id, doc.createdAt)
  const titles = { kn: doc.title?.kn ?? doc.title, en: doc.title?.en ?? doc.title } as Record<Locale, string>
  const build = (w: Group, locale: Locale, fallback: boolean) => {
    const template = w[event] || (fallback ? developmentTextsEn.notices![event] : '')
    return template ? fill(template, { project: titles[locale] || reference }) : undefined
  }
  for (const s of submissions.docs) {
    const residentId = typeof s.resident === 'object' && s.resident ? (s.resident as { id: number }).id : (s.resident as number | null)
    if (!residentId) continue // anonymised (account deleted)
    await notifyResident(
      req.payload,
      residentId,
      {
        category: 'project',
        title: { kn: build(kn, 'kn', false), en: build(en, 'en', true) },
        message: { kn: kn.projectMessage || undefined, en: en.projectMessage || developmentTextsEn.notices!.projectMessage },
        link: (language) => projectPath(language, reference),
        dedupeKey: `development-project:${doc.id}:${doc.status}:${s.id}`,
      },
      req,
    )
  }
  return doc
}
