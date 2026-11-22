import type { Payload } from 'payload'

import { notifyOffice, overdueComplaintsNotice } from '@/email/officeNotices'
import { writeAudit } from '@/lib/audit'

import { isOverdue, reopenPeriodOver } from './workflow'

/**
 * The daily complaint check (Phase 2, D8), run with the existing 6:00 AM schedule
 * (`/api/news-sync`; no extra job):
 *
 * 1. Overdue flag: set on open complaints past their response or resolution deadline, cleared when
 *    no longer true. Newly flagged ones are audited (by reference) and listed in ONE office email.
 * 2. Resolved complaints whose reopen period has ended are closed (with history and a notice),
 *    through the normal workflow rules.
 *
 * Safe to run twice: a complaint is flagged and emailed only when its flag changes.
 */
export type ComplaintCheckResult = { flagged: number; cleared: number; autoClosed: number; emailed: boolean }

const PAGE = 200

export async function runComplaintChecks(payload: Payload, now = new Date()): Promise<ComplaintCheckResult> {
  const result: ComplaintCheckResult = { flagged: 0, cleared: 0, autoClosed: 0, emailed: false }
  const newlyFlagged: string[] = []

  // 1. Overdue flags: every complaint that is flagged, or has a deadline and is still open.
  for (let page = 1; ; page++) {
    const batch = await payload.find({
      collection: 'resident-submissions',
      where: {
        and: [
          { kind: { equals: 'complaint' } },
          {
            or: [
              { overdue: { equals: true } },
              { and: [{ status: { in: ['submitted', 'under_review', 'assigned', 'in_progress'] } }, { or: [{ responseDueAt: { exists: true } }, { resolutionDueAt: { exists: true } }] }] },
            ],
          },
        ],
      },
      select: { reference: true, kind: true, status: true, overdue: true, responseDueAt: true, resolutionDueAt: true, lastResponseAt: true },
      sort: 'id',
      page,
      limit: PAGE,
      depth: 0,
      overrideAccess: true,
    })
    for (const c of batch.docs) {
      const due = isOverdue(c, now)
      if (due === Boolean(c.overdue)) continue
      // Only the flag: a direct write, without the workflow hooks (nothing else changes).
      await payload.db.updateOne({ collection: 'resident-submissions', id: c.id, data: { overdue: due }, returning: false })
      if (due) {
        result.flagged++
        newlyFlagged.push(String(c.reference))
        await writeAudit(payload, undefined, {
          action: 'submission.overdue_flagged',
          module: 'complaints',
          targetCollection: 'resident-submissions',
          recordId: c.id,
          recordTitle: String(c.reference),
          actor: { type: 'system', label: 'Daily complaint check' },
        })
      } else result.cleared++
    }
    if (!batch.hasNextPage) break
  }

  // 2. Resolved complaints past the reopen period are closed.
  const settings = (await payload.findGlobal({ slug: 'site-settings', depth: 0 }).catch(() => null)) as
    | { residentServices?: { reopenWithinDays?: number | null } }
    | null
  const reopenWithinDays = settings?.residentServices?.reopenWithinDays ?? 30
  const cutoff = new Date(now.getTime() - reopenWithinDays * 86_400_000).toISOString()
  // Each round closes everything it fetched, so the loop ends when none are left.
  for (;;) {
    const due = await payload.find({
      collection: 'resident-submissions',
      where: { and: [{ kind: { equals: 'complaint' } }, { status: { equals: 'resolved' } }, { resolvedAt: { less_than: cutoff } }] },
      select: { resolvedAt: true },
      sort: 'id',
      limit: PAGE,
      depth: 0,
      overrideAccess: true,
    })
    const closing = due.docs.filter((c) => reopenPeriodOver(c.resolvedAt, reopenWithinDays, now))
    if (!closing.length) break
    for (const c of closing) {
      await payload.update({ collection: 'resident-submissions', id: c.id, data: { status: 'closed' } as never, overrideAccess: true })
      result.autoClosed++
    }
  }

  if (newlyFlagged.length) result.emailed = await notifyOffice(payload, overdueComplaintsNotice(newlyFlagged))
  return result
}
