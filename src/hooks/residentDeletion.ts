import { randomBytes } from 'node:crypto'
import { APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook } from 'payload'

import { isSuperAdmin } from '@/access/roles'
import { anonymiseResidentRecords } from '@/lib/residentServices/privacy'

type DeletionRequest = {
  requestedAt?: string | null
  reason?: string | null
  decision?: string | null
  decisionReason?: string | null
  decidedAt?: string | null
  decidedBy?: number | { id: number } | null
}

/** Set by `applyDeletionDecision` for `finishDeletionApproval` (same request only). */
const APPROVED_EMAIL = 'deletionApprovedEmail'

/**
 * The Super Admin's decision on a resident's deletion request. Made in the resident's "Account
 * deletion request" fields in the admin (choose Approve or Reject, give a reason, Save) — or by
 * server code through `decideAccountDeletion`. One save does everything:
 *
 * - Reject → the account is Active again.
 * - Approve → the account is ANONYMISED, not removed: name, last name, email, mobile, ward and any pending
 *   email change are erased, the status becomes Deleted and every session ends (the next hook
 *   clears sessions for Deleted accounts). The record itself, and anything linked to it, stays
 *   for audit and legal retention without the personal details.
 *
 * Who may decide is the field rules' job (Super Admin, only while the request is open); this
 * hook runs after them, so it may also fill in the read-only parts (when, by whom).
 */
export const applyDeletionDecision: CollectionBeforeChangeHook = ({ context, data, originalDoc, operation, req }) => {
  if (operation !== 'update' || !originalDoc) return data
  const before = (originalDoc.deletionRequest ?? {}) as DeletionRequest
  const asked = (data.deletionRequest ?? {}) as DeletionRequest
  const decision = asked.decision
  if (decision === before.decision || (decision !== 'approved' && decision !== 'rejected')) return data
  if (originalDoc.accountStatus !== 'deletion-requested') {
    throw new APIError('There is no open deletion request for this resident.', 400, undefined, true)
  }
  const reason = typeof asked.decisionReason === 'string' ? asked.decisionReason.trim() : ''
  // No reason: nothing is applied — the field's own check then refuses the save and marks the field.
  if (!reason) return data

  const decidedBy = isSuperAdmin(req.user) ? Number(req.user!.id) : ((context?.deletionDecidedBy as number | undefined) ?? null)
  // Everything except the decision comes from the saved request, never from the browser.
  const decided: DeletionRequest = {
    ...before,
    decision,
    decisionReason: reason.slice(0, 1000),
    decidedAt: new Date().toISOString(),
    decidedBy,
  }
  if (decision === 'rejected') {
    data.accountStatus = 'active'
    data.deletionRequest = decided
    data.statusChange = { ...(data.statusChange ?? {}), reason: `Deletion request rejected: ${reason}`.slice(0, 500) }
    return data
  }
  Object.assign(data, {
    name: 'Deleted resident',
    lastName: null,
    email: `deleted-${originalDoc.id}-${randomBytes(4).toString('hex')}@deleted.invalid`,
    mobile: null,
    ward: null,
    accountStatus: 'deleted',
    // The resident's own reason may contain personal details: not kept.
    deletionRequest: { ...decided, reason: null },
    emailChange: { newEmail: null, tokenHash: null, expiresAt: null },
    registrationKey: null,
    statusChange: { ...(data.statusChange ?? {}), reason: `Deletion approved: ${reason}`.slice(0, 500) },
  })
  req.context[APPROVED_EMAIL] = originalDoc.email
  return data
}

/**
 * After an approved deletion is saved (same database transaction): no password is left on the
 * account, Resident Services records are anonymised, and earlier Audit Log entries keep their
 * events but lose the personal details. Runs
 * after the audit hook, so the entry for this decision is covered too.
 */
export const finishDeletionApproval: CollectionAfterChangeHook = async ({ doc, req }) => {
  const oldEmail = req.context[APPROVED_EMAIL]
  if (typeof oldEmail !== 'string') return doc
  delete req.context[APPROVED_EMAIL]
  await req.payload.db.updateOne({ collection: 'residents', id: doc.id, data: { hash: null, salt: null }, req, returning: false })
  // Phase 2, Stage 2.7: their submissions become anonymous records, their notices are deleted and
  // their place suggestions lose the link and contact details (see lib/residentServices/privacy.ts).
  await anonymiseResidentRecords(req, doc.id)
  await req.payload.update({
    collection: 'audit-log',
    where: {
      or: [
        { actorResident: { equals: doc.id } },
        { and: [{ targetCollection: { equals: 'residents' } }, { recordId: { equals: doc.id } }] },
        // Failed sign-ins and reset requests are recorded by email only (no account ID).
        { and: [{ targetCollection: { equals: 'residents' } }, { recordTitle: { equals: oldEmail } }] },
      ],
    },
    data: { actorLabel: 'Deleted resident', recordTitle: 'Deleted resident', changes: null },
    overrideAccess: true,
    req,
  })
  return doc
}
