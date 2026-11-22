import type { PayloadRequest } from 'payload'

import { fill } from '@/email/layout'
import type { Locale } from '@/i18n/config'
import { notifyResident } from '@/lib/notifications/notifyResident'
import { residentServicesNoticesEn, residentServicesTextsEn } from '@/seed/residentServicesTexts'

import { EMAIL_EVENTS, queueEmailCopy } from './emailCopy'
import { kindInfo, statusTextKey, submissionPath, type SubmissionKind, type SubmissionStatus } from './workflow'

/**
 * Website notices to a resident about their OWN submission (Phase 2): received, more information
 * needed, a reply, status changes, resolved / answered, closed, not accepted, reopened.
 *
 * - Written in both languages from the CMS (Resident Services Notices + status labels);
 *   `notifyResident()` stores the resident's language, or the other one when a text is missing.
 * - The resident's topic choices apply (feedback / project / complaint); never the emergency topic.
 * - Each notice has a fixed key, so a repeated save never sends it twice.
 * - Saved in the same database transaction as the change that caused it.
 */
export type NoticeEvent =
  | 'received'
  | 'statusChanged'
  | 'infoRequested'
  | 'replied'
  | 'resolved'
  | 'responded'
  | 'closed'
  | 'rejected'
  | 'reopened'

type Group = Record<string, string | null | undefined>

/** The notice for a status change, or null when the resident made it themself (withdrawal). */
export function eventForStatus(kind: SubmissionKind, to: SubmissionStatus, reopen: boolean): NoticeEvent | null {
  if (reopen) return 'reopened'
  switch (to) {
    case 'needs_information':
      return 'infoRequested'
    case 'resolved':
      return kind === 'complaint' ? 'resolved' : 'responded'
    case 'closed':
      return 'closed'
    case 'rejected':
      return 'rejected'
    case 'withdrawn':
      return null
    default:
      return 'statusChanged'
  }
}

/**
 * The wording in one language. Read WITHOUT the saving request: reading both languages at once on a
 * shared request would let one read switch the other's language (each read sets `req.locale`).
 */
async function wording(req: PayloadRequest, locale: Locale) {
  const opts = { locale, fallbackLocale: false as const, depth: 0 }
  const [notices, texts] = await Promise.all([
    req.payload.findGlobal({ slug: 'resident-services-notices', ...opts }).catch(() => null),
    req.payload.findGlobal({ slug: 'resident-services-texts', ...opts }).catch(() => null),
  ])
  return {
    notices: ((notices as { notices?: Group } | null)?.notices ?? {}) as Group,
    statuses: ((texts as { statuses?: Group } | null)?.statuses ?? {}) as Group,
  }
}

export async function notifySubmission(
  req: PayloadRequest,
  submission: { id: number; kind: unknown; reference?: unknown; resident: unknown },
  event: NoticeEvent,
  key: string,
  status?: SubmissionStatus,
) {
  const residentId = typeof submission.resident === 'object' ? (submission.resident as { id: number })?.id : (submission.resident as number)
  const reference = typeof submission.reference === 'string' ? submission.reference : ''
  if (!residentId || !reference) return null
  const kind = submission.kind as SubmissionKind
  const [kn, en] = await Promise.all([wording(req, 'kn'), wording(req, 'en')])
  // English starting texts as a last resort, so a notice is never lost to an empty CMS field.
  const fallback = { notices: residentServicesNoticesEn.notices, statuses: residentServicesTextsEn.statuses }
  const build = (w: typeof kn, emptyFallback: boolean) => {
    const template = w.notices[event] || (emptyFallback ? fallback.notices[event] : '')
    if (!template) return undefined
    const statusKey = status ? statusTextKey(kind, status) : ''
    const statusWord = (statusKey && (w.statuses[statusKey] || (emptyFallback ? fallback.statuses[statusKey] : ''))) || ''
    return fill(template, { reference, status: statusWord })
  }
  const message = (w: typeof kn) => w.notices.openToRead || undefined
  const id = await notifyResident(
    req.payload,
    residentId,
    {
      category: kindInfo(kind).topic,
      title: { kn: build(kn, false), en: build(en, true) },
      message: { kn: message(kn), en: message(en) ?? fallback.notices.openToRead },
      link: (language) => submissionPath(language, reference),
      dedupeKey: `submission:${submission.id}:${key}`,
    },
    req,
  )
  // D11: the email copy (sent after this save is final; see emailCopy.ts).
  if (id && EMAIL_EVENTS.includes(event)) await queueEmailCopy(req.payload, id)
  return id
}
