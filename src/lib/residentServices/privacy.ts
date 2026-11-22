import type { Payload, PayloadRequest, Where } from 'payload'

import { writeAudit } from '@/lib/audit'

import { FINAL_STATUSES, kindInfo, type SubmissionKind } from './workflow'

/**
 * Phase 2, Stage 2.7 — removing a resident's personal details from Resident Services, as approved:
 *
 * When their account deletion is approved, and when a finished submission passes the retention
 * period, the record is ANONYMISED, never deleted:
 * - the link to the resident is removed (the admin shows the record as from a Deleted resident);
 * - everything the resident wrote is replaced: title, description, project name and place, rating
 *   comment, and their own history entries (information they gave, reopen and withdrawal reasons);
 * - kind, category, status, dates, reference, department, rating number and outcome are kept
 *   (non-identifying; the Panchayat's statistics), and so are staff replies and internal notes.
 *
 * On account deletion also: the resident's notifications are deleted, and their place suggestions
 * lose the link and the name and contact fields.
 *
 * Direct database writes: these are server corrections, not workflow steps, so the workflow rules
 * (which would refuse to change a resident's words) are not involved. Each record is audited.
 */
export const REMOVED_ON_REQUEST = 'Removed at the resident’s request'
export const REMOVED_BY_RETENTION = 'Removed after the retention period'
const DELETED_RESIDENT = 'Deleted resident'
/** History entries whose text the resident wrote. */
const RESIDENT_WRITTEN = ['resident_message', 'reopen', 'withdrawal']

const PAGE = 100

type Why = 'account_deleted' | 'retention'

async function anonymiseOne(
  payload: Payload,
  doc: { id: number; kind: string; reference?: string | null; ratingComment?: string | null; projectName?: string | null; projectPlace?: string | null },
  text: string,
  why: Why,
  req?: Partial<PayloadRequest>,
) {
  // The resident's own history entries lose their words; every entry loses the link to them.
  await payload.db.updateMany({
    collection: 'submission-updates',
    where: {
      and: [
        { submission: { equals: doc.id } },
        { or: [{ type: { in: RESIDENT_WRITTEN } }, { authorResident: { exists: true } }] },
      ],
    },
    data: { message: text, authorResident: null, authorLabel: DELETED_RESIDENT },
    req,
    returning: false,
  })
  await payload.db.updateMany({
    collection: 'submission-updates',
    where: { submission: { equals: doc.id } },
    data: { resident: null },
    req,
    returning: false,
  })
  // The record itself last: once it is marked anonymised, the daily check skips it, so it must not
  // be marked before its history is clean.
  const now = new Date().toISOString()
  await payload.db.updateOne({
    collection: 'resident-submissions',
    id: doc.id,
    data: {
      resident: null,
      title: text,
      description: text,
      ...(doc.projectName ? { projectName: text } : {}),
      projectPlace: null,
      ...(doc.ratingComment ? { ratingComment: text } : {}),
      senderHash: null,
      anonymisedAt: now,
    },
    req,
    returning: false,
  })
  const kind = doc.kind as SubmissionKind
  await writeAudit(
    payload,
    req,
    {
      action: 'submission.anonymised',
      module: kindInfo(kind).module,
      targetCollection: 'resident-submissions',
      recordId: doc.id,
      recordTitle: doc.reference ?? `#${doc.id}`,
      result: why === 'account_deleted' ? 'Account deletion approved' : 'Retention period passed',
      ...(why === 'retention' && { actor: { type: 'system', label: 'System (daily check)' } }),
    },
    { sameTransaction: Boolean(req) },
  )
}

const SELECT = { reference: true, kind: true, ratingComment: true, projectName: true, projectPlace: true } as const

/**
 * Everything for an approved account deletion. Runs in the same database transaction as the
 * approval (`req`), so either all of it is saved or none of it.
 */
export async function anonymiseResidentRecords(req: PayloadRequest, residentId: number) {
  const { payload } = req
  let submissions = 0
  // Always the first page: anonymised records drop out of the query.
  for (;;) {
    const batch = await payload.find({
      collection: 'resident-submissions',
      where: { resident: { equals: residentId } },
      select: SELECT,
      sort: 'id',
      limit: PAGE,
      depth: 0,
      overrideAccess: true,
      req,
    })
    if (!batch.docs.length) break
    for (const doc of batch.docs) await anonymiseOne(payload, doc as never, REMOVED_ON_REQUEST, 'account_deleted', req)
    submissions += batch.docs.length
  }
  // Any history entry still linked (e.g. on a record that was already anonymised).
  await payload.db.updateMany({
    collection: 'submission-updates',
    where: { or: [{ resident: { equals: residentId } }, { authorResident: { equals: residentId } }] },
    data: { resident: null, authorResident: null },
    req,
    returning: false,
  })
  await payload.db.deleteMany({ collection: 'notifications', where: { recipientResident: { equals: residentId } }, req })
  await payload.db.updateMany({
    collection: 'content-submissions',
    where: { resident: { equals: residentId } },
    data: { resident: null, submitterName: null, contact: null },
    req,
    returning: false,
  })
  return { submissions }
}

export type RetentionResult = { anonymised: number; failed: number; notificationsRemoved: number }

const DAY = 86_400_000
/** Approved: read notices go after 12 months, unread ones after 24. */
export const NOTIFICATION_RETENTION = { readMonths: 12, unreadMonths: 24 }
const monthsAgo = (now: Date, months: number) => {
  const d = new Date(now)
  d.setUTCMonth(d.getUTCMonth() - months)
  return d.toISOString()
}

/**
 * The daily retention check (with the 6:00 AM run): finished submissions closed more than the set
 * number of years ago are anonymised (never deleted), each in its own transaction (a failure leaves
 * that record unchanged, to be tried again the next day), and old residents' notifications are
 * removed (staff notices are not touched). Safe to run twice: anonymised records are skipped.
 */
export async function runRetention(payload: Payload, now = new Date()): Promise<RetentionResult> {
  const settings = (await payload.findGlobal({ slug: 'site-settings', depth: 0 }).catch(() => null)) as
    | { residentServices?: { keepFinishedYears?: number | null } }
    | null
  const years = Math.max(1, settings?.residentServices?.keepFinishedYears ?? 3)
  const cutoff = new Date(now.getTime() - Math.round(years * 365.25) * DAY).toISOString()
  let anonymised = 0
  const failed: number[] = []
  for (;;) {
    const batch = await payload.find({
      collection: 'resident-submissions',
      where: {
        and: [
          { status: { in: [...FINAL_STATUSES] } },
          { closedAt: { less_than: cutoff } },
          { anonymisedAt: { exists: false } },
          ...(failed.length ? [{ id: { not_in: failed } }] : []),
        ],
      },
      select: SELECT,
      sort: 'id',
      limit: PAGE,
      depth: 0,
      overrideAccess: true,
    })
    if (!batch.docs.length) break
    for (const doc of batch.docs) {
      // Each record all-or-nothing: its history, the record and its audit entry are saved together.
      const transactionID = await payload.db.beginTransaction()
      const req = { payload, transactionID: transactionID ?? undefined, context: {} } as unknown as PayloadRequest
      try {
        await anonymiseOne(payload, doc as never, REMOVED_BY_RETENTION, 'retention', req)
        if (transactionID) await payload.db.commitTransaction(transactionID)
        anonymised++
      } catch (err) {
        if (transactionID) await payload.db.rollbackTransaction(transactionID).catch(() => undefined)
        // Left exactly as it was; skipped for the rest of this run and tried again tomorrow.
        failed.push(doc.id)
        payload.logger.error({ err }, `Retention: submission ${doc.id} could not be anonymised; left unchanged`)
      }
    }
  }

  // Residents' notices only (the approved Resident Services retention); staff notices are kept.
  const old: Where = {
    and: [
      { recipientResident: { exists: true } },
      {
        or: [
          { and: [{ readAt: { exists: true } }, { createdAt: { less_than: monthsAgo(now, NOTIFICATION_RETENTION.readMonths) } }] },
          { createdAt: { less_than: monthsAgo(now, NOTIFICATION_RETENTION.unreadMonths) } },
        ],
      },
    ],
  }
  const { totalDocs: notificationsRemoved } = await payload.count({ collection: 'notifications', where: old, overrideAccess: true })
  if (notificationsRemoved) {
    await payload.db.deleteMany({ collection: 'notifications', where: old })
    await writeAudit(payload, undefined, {
      action: 'notifications.cleaned',
      module: 'residents',
      targetCollection: 'notifications',
      recordTitle: `${notificationsRemoved} old resident notifications`,
      result: `Read notices older than ${NOTIFICATION_RETENTION.readMonths} months and all older than ${NOTIFICATION_RETENTION.unreadMonths} months removed`,
      actor: { type: 'system', label: 'System (daily check)' },
    })
  }
  return { anonymised, failed: failed.length, notificationsRemoved }
}
