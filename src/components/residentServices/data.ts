import 'server-only'

import { cache } from 'react'

import { getPayloadClient } from '@/auth/residentSession'
import { accountMessages } from '@/components/account/accountTexts'
import type { AccountTexts } from '@/email/texts'
import type { Locale } from '@/i18n/config'
import { kindTextKey, statusTextKey, type SubmissionKind, type SubmissionStatus } from '@/lib/residentServices/workflow'
import type { Resident, ResidentComplaintsText, ResidentHistoryText, ResidentServicesText } from '@/payload-types'
import type { AccountMessage } from '@/utilities/accountForms'

/**
 * Data for the Resident Services pages (Phase 2). Every query about submissions runs with the
 * signed-in resident's own access rights, so another resident's records are never returned.
 */
export type ServicesTexts = ResidentServicesText

/** The page wording in this language (the other language fills gaps, as on the account pages). */
export const servicesTexts = cache(async (locale: Locale): Promise<ServicesTexts> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({
    slug: 'resident-services-texts',
    locale,
    fallbackLocale: locale === 'kn' ? 'en' : 'kn',
    depth: 0,
  })
})

/** Message codes → words: the account forms' messages plus the services' own. */
export function servicesMessages(t: AccountTexts, s: ServicesTexts, k?: ResidentComplaintsText): Partial<Record<AccountMessage, string>> {
  const out = accountMessages(t)
  for (const [key, value] of Object.entries(s.messages ?? {})) {
    if (typeof value === 'string' && value) out[key as AccountMessage] = value
  }
  if (s.common?.sent) out.submissionSent = s.common.sent
  if (k?.rating?.done) out.rated = k.rating.done
  if (k?.reopen?.done) out.reopened = k.reopen.done
  return out
}

export const statusLabel = (s: ServicesTexts, kind: SubmissionKind, status: SubmissionStatus) =>
  (s.statuses as Record<string, string | null | undefined> | undefined)?.[statusTextKey(kind, status)] ?? status

export const kindLabel = (s: ServicesTexts, kind: SubmissionKind) =>
  (s.kinds as Record<string, string | null | undefined> | undefined)?.[kindTextKey(kind)] ?? kind

const as = (resident: Resident) => ({ overrideAccess: false as const, user: { ...resident, collection: 'residents' } as never })

/** The resident's own submissions, newest first, a page at a time (only what the list shows). */
export async function ownSubmissions(resident: Resident, opts: { kind?: SubmissionKind; page?: number; limit?: number } = {}) {
  const payload = await getPayloadClient()
  return payload.find({
    collection: 'resident-submissions',
    where: opts.kind ? { kind: { equals: opts.kind } } : {},
    sort: '-createdAt',
    page: opts.page ?? 1,
    limit: opts.limit ?? 10,
    depth: 0,
    select: { reference: true, kind: true, title: true, status: true, createdAt: true, lastResponseAt: true },
    ...as(resident),
  })
}

/** Categories offered for a service (active ones, in the page's language). */
export async function categoriesFor(kind: 'feedback' | 'complaint', locale: Locale) {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'complaint-categories',
    where: { and: [{ status: { equals: 'active' } }, { usedFor: { in: [kind] } }] },
    sort: 'sortOrder',
    limit: 100,
    depth: 0,
    locale,
    fallbackLocale: locale === 'kn' ? 'en' : 'kn',
    select: { name: true },
    overrideAccess: false,
  })
  return found.docs.filter((c) => c.name).map((c) => ({ value: String(c.id), label: c.name as string }))
}

/** One of the resident's own submissions with its resident-visible history, or null. */
export async function ownSubmission(resident: Resident, reference: string, locale: Locale) {
  if (!/^[A-Z]{2}-\d{4}-\d{6,}$/.test(reference)) return null
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'resident-submissions',
    where: { reference: { equals: reference } },
    limit: 1,
    depth: 1,
    locale,
    fallbackLocale: locale === 'kn' ? 'en' : 'kn',
    select: {
      reference: true,
      kind: true,
      title: true,
      description: true,
      category: true,
      projectName: true,
      projectPlace: true,
      issueType: true,
      status: true,
      rejectionReason: true,
      rejectionNote: true,
      createdAt: true,
      lastResponseAt: true,
      resolvedAt: true,
      closedAt: true,
      rating: true,
      outcome: true,
    },
    populate: { 'complaint-categories': { name: true } },
    ...as(resident),
  })
  const submission = found.docs[0]
  if (!submission) return null
  const history = await payload.find({
    collection: 'submission-updates',
    where: { submission: { equals: submission.id } },
    sort: 'createdAt',
    limit: 200,
    depth: 0,
    select: { type: true, message: true, toStatus: true, authorResident: true, createdAt: true },
    ...as(resident),
  })
  return { submission, history: history.docs }
}

/** What a project suggestion is about, in the page's language (stored values never change). */
export function issueTypeOptions(s: ServicesTexts) {
  const p = s.projects ?? {}
  return [
    { value: 'suggestion', label: p.issueSuggestion ?? 'suggestion' },
    { value: 'delay', label: p.issueDelay ?? 'delay' },
    { value: 'quality', label: p.issueQuality ?? 'quality' },
    { value: 'other', label: p.issueOther ?? 'other' },
  ]
}

export type ComplaintsTexts = ResidentComplaintsText

/** The complaints wording in this language (the other language fills gaps). */
export const complaintsTexts = cache(async (locale: Locale): Promise<ComplaintsTexts> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({
    slug: 'resident-complaints-texts',
    locale,
    fallbackLocale: locale === 'kn' ? 'en' : 'kn',
    depth: 0,
  })
})

/**
 * Whether the resident may still reopen their resolved complaint, and until when. Uses the
 * internal reopen count (read on the server only; never sent to the page as such) and the
 * Super Admin's settings. The collection checks all of this again when they press the button.
 */
export async function reopenWindow(submissionId: number, resolvedAt: string | null | undefined) {
  if (!resolvedAt) return null
  const payload = await getPayloadClient()
  const [doc, settings] = await Promise.all([
    payload.findByID({ collection: 'resident-submissions', id: submissionId, depth: 0, select: { reopenCount: true }, overrideAccess: true }),
    payload.findGlobal({ slug: 'site-settings', depth: 0 }),
  ])
  const days = settings.residentServices?.reopenWithinDays ?? 30
  const max = settings.residentServices?.maxReopens ?? 2
  const until = new Date(new Date(resolvedAt).getTime() + days * 86_400_000)
  if ((doc.reopenCount ?? 0) >= max || until.getTime() < Date.now()) return null
  return { until: until.toISOString() }
}

export type HistoryTexts = ResidentHistoryText

/** The My Submissions wording in this language (the other language fills gaps). */
export const historyTexts = cache(async (locale: Locale): Promise<HistoryTexts> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({
    slug: 'resident-history-texts',
    locale,
    fallbackLocale: locale === 'kn' ? 'en' : 'kn',
    depth: 0,
  })
})

/** The My Submissions filters, as they appear in the address (?type=…). */
export const HISTORY_FILTERS = [
  { value: 'complaints', kind: 'complaint', text: 'filterComplaints' },
  { value: 'feedback', kind: 'panchayat_feedback', text: 'filterFeedback' },
  { value: 'projects', kind: 'project_suggestion', text: 'filterProjects' },
] as const satisfies readonly { value: string; kind: SubmissionKind; text: keyof NonNullable<HistoryTexts['history']> }[]

/** The email-copy wording (Resident Services Notices → Email copies) in this language. */
export const emailCopyTexts = cache(async (locale: Locale) => {
  const payload = await getPayloadClient()
  const global = await payload.findGlobal({
    slug: 'resident-services-notices',
    locale,
    fallbackLocale: locale === 'kn' ? 'en' : 'kn',
    depth: 0,
  })
  return ((global as { emails?: Record<string, string | null | undefined> }).emails ?? {}) as Record<string, string | null | undefined>
})

/** A place suggestion as the resident sees it in My Submissions (never the office's notes). */
export type PlaceItem = { id: string; kind: 'place'; title: string; status: string; createdAt: string }

/**
 * The resident's own place suggestions (Phase 2, Stage 2.6). The collection is the Super Admin's
 * only, so this reads it on the server filtered by the SIGNED-IN resident's id, and returns just the
 * place name, status and date — never the details, contact fields or the office's notes.
 */
async function ownPlaceSuggestions(resident: Resident, page: number, limit: number) {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'content-submissions',
    where: { resident: { equals: resident.id } },
    sort: '-createdAt',
    page,
    limit,
    depth: 0,
    select: { placeName: true, status: true, createdAt: true },
    overrideAccess: true,
  })
  return {
    ...found,
    docs: found.docs.map((d): PlaceItem => ({ id: `place-${d.id}`, kind: 'place', title: d.placeName, status: d.status, createdAt: d.createdAt })),
  }
}

export type HistoryFilter = (typeof HISTORY_FILTERS)[number]['value'] | 'places'

/**
 * My Submissions: one service, the place suggestions, or everything newest first. "Everything"
 * merges the two collections by date: it reads the newest `page × limit` of each and cuts out the
 * page (a resident's own records only, so the numbers stay small).
 */
export async function ownHistory(resident: Resident, opts: { filter?: HistoryFilter; page?: number; limit?: number } = {}) {
  const page = opts.page ?? 1
  const limit = opts.limit ?? 10
  const service = HISTORY_FILTERS.find((f) => f.value === opts.filter)
  if (service) return ownSubmissions(resident, { kind: service.kind, page, limit })
  if (opts.filter === 'places') return ownPlaceSuggestions(resident, page, limit)
  const [subs, places] = await Promise.all([
    ownSubmissions(resident, { page: 1, limit: page * limit }),
    ownPlaceSuggestions(resident, 1, page * limit),
  ])
  const totalDocs = subs.totalDocs + places.totalDocs
  const docs = [...subs.docs, ...places.docs]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .slice((page - 1) * limit, page * limit)
  return { docs, totalDocs, totalPages: Math.ceil(totalDocs / limit), page }
}
