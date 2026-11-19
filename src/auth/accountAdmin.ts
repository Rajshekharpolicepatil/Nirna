import { randomBytes } from 'node:crypto'

import type { Payload } from 'payload'

/**
 * Account operations used by the Super Admin's account menu (and by tests). Plain server code:
 * the callers check who is asking.
 */

export type AccountCollection = 'users' | 'residents'

/** End every session of an account now (they must sign in again). */
export async function revokeSessions(payload: Payload, collection: AccountCollection, id: number) {
  await payload.db.updateOne({ collection, id, data: { sessions: [] }, returning: false })
}

/**
 * Send a new email-verification link to a resident who has not verified yet. The old link stops
 * working (the token is replaced). Uses the same email as registration.
 */
export async function resendResidentVerification(payload: Payload, id: number): Promise<'sent' | 'already-verified'> {
  const resident = await payload.db.findOne<{ id: number; email: string; _verified?: boolean; name?: string; preferredLanguage?: string }>({
    collection: 'residents',
    where: { id: { equals: id } },
  })
  if (!resident) throw new Error('Unknown resident.')
  if (resident._verified) return 'already-verified'
  const token = randomBytes(20).toString('hex')
  await payload.db.updateOne({ collection: 'residents', id, data: { _verificationToken: token }, returning: false })
  const verify = payload.collections.residents.config.auth.verify
  if (verify && typeof verify === 'object') {
    const req = { payload } as never
    await payload.sendEmail({
      to: resident.email,
      subject: verify.generateEmailSubject
        ? await verify.generateEmailSubject({ req, token, user: resident })
        : 'Confirm your email address',
      html: verify.generateEmailHTML ? await verify.generateEmailHTML({ req, token, user: resident }) : token,
    })
  }
  return 'sent'
}

/** The resident asks for their account to be deleted (Resident Dashboard, Phase 4). */
export async function requestAccountDeletion(payload: Payload, id: number, reason?: string) {
  await payload.update({
    collection: 'residents',
    id,
    data: {
      accountStatus: 'deletion-requested',
      deletionRequest: {
        requestedAt: new Date().toISOString(),
        reason: reason?.slice(0, 1000) || null,
        decision: 'pending',
        decisionReason: null,
        decidedAt: null,
        decidedBy: null,
      },
    },
    overrideAccess: true,
  })
}

/** The resident withdraws their request before it is decided. */
export async function cancelAccountDeletion(payload: Payload, id: number) {
  await payload.update({
    collection: 'residents',
    id,
    data: {
      accountStatus: 'active',
      deletionRequest: { requestedAt: null, reason: null, decision: null, decisionReason: null, decidedAt: null, decidedBy: null },
    },
    overrideAccess: true,
  })
}

/**
 * The Super Admin's decision on a deletion request, always with a reason — the same as choosing
 * Approve or Reject in the resident's "Account deletion request" fields in the admin and saving.
 * The Residents hook `applyDeletionDecision` does the work (see hooks/residentDeletion.ts).
 */
export async function decideAccountDeletion(
  payload: Payload,
  args: { residentId: number; decision: 'approved' | 'rejected'; reason: string; decidedBy: number },
) {
  const reason = args.reason.trim()
  if (!reason) throw new Error('A reason is required.')
  const resident = await payload.findByID({ collection: 'residents', id: args.residentId, depth: 0, overrideAccess: true })
  if (resident.accountStatus !== 'deletion-requested') throw new Error('There is no open deletion request.')
  await payload.update({
    collection: 'residents',
    id: args.residentId,
    data: { deletionRequest: { decision: args.decision, decisionReason: reason } },
    overrideAccess: true,
    context: { deletionDecidedBy: args.decidedBy },
  })
}
