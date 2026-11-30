import 'server-only'

import { getPayloadClient } from '@/auth/residentSession'
import { liveAnnouncements } from '@/components/development/announcements'
import { approvedLedger } from '@/components/development/finance'
import type { Locale } from '@/i18n/config'
import { PROJECT_STATUSES, projectReference, type ProjectStatus } from '@/lib/development/projects'
import type { DashboardText } from '@/payload-types'

/**
 * The public development dashboard (Phase 3, Stage 3.6). Every figure is read with PUBLIC access,
 * so it can only ever count published projects, approved financial entries and resolutions of
 * approved minutes — each one traceable to the public lists the dashboard links to. The page is
 * cached and rebuilt when any of those records change (and every few minutes, for timed
 * announcements), so nothing is recalculated per visit.
 */
const PUBLIC = { overrideAccess: false, user: null, fallbackLocale: false } as const

export async function dashboardTexts(locale: Locale): Promise<DashboardText> {
  const payload = await getPayloadClient()
  return payload.findGlobal({ slug: 'dashboard-texts', locale, fallbackLocale: locale === 'kn' ? 'en' : 'kn', depth: 0 })
}

/** Published projects per status (and in total). */
export async function projectCounts() {
  const payload = await getPayloadClient()
  const counts = await Promise.all(
    PROJECT_STATUSES.map(async (s) => [s.value, (await payload.count({ collection: 'development-projects', where: { status: { equals: s.value } }, ...PUBLIC })).totalDocs] as const),
  )
  const byStatus = Object.fromEntries(counts) as Record<ProjectStatus, number>
  return { byStatus, total: counts.reduce((sum, [, n]) => sum + n, 0) }
}

/** Approved finances over all years: received (and with documents), spent, balance — in paise. */
export async function financeTotals() {
  const { overall } = await approvedLedger(null)
  return overall
}

/** The latest public progress updates of published projects. */
export async function recentUpdates(locale: Locale, limit = 5) {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'project-updates',
    sort: '-date',
    limit,
    depth: 1,
    locale,
    select: { title: true, date: true, progressPercent: true, project: true },
    populate: { 'development-projects': { title: true, createdAt: true } },
    ...PUBLIC,
  })
  return found.docs.flatMap((u) =>
    typeof u.project === 'object' && u.project ? [{ id: u.id, title: u.title, date: u.date, progressPercent: u.progressPercent, project: { title: u.project.title, reference: projectReference(u.project.id, u.project.createdAt) } }] : [],
  )
}

/** The latest resolutions of meetings whose minutes are approved. */
export async function recentDecisions(locale: Locale, limit = 5) {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'meeting-resolutions',
    sort: '-createdAt',
    limit,
    depth: 1,
    locale,
    select: { title: true, number: true, decision: true, meeting: true },
    populate: { meetings: { title: true, slug: true, startsAt: true } },
    ...PUBLIC,
  })
  return found.docs.flatMap((r) => (typeof r.meeting === 'object' && r.meeting ? [{ ...r, meeting: r.meeting }] : []))
}

/** The latest live announcements (started, not expired). */
export const recentAnnouncements = (locale: Locale, limit = 4) => liveAnnouncements(locale, {}, limit)
