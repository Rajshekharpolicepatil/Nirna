import { createHash } from 'node:crypto'

import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionAfterDeleteHook,
  CollectionAfterErrorHook,
  CollectionAfterForgotPasswordHook,
  CollectionAfterLoginHook,
  CollectionAfterLogoutHook,
  PayloadRequest,
} from 'payload'

import { isSuperAdmin } from '@/access/roles'
import type { AuditAction, AuditModule } from '@/collections/AuditLog'
import { type AuditEntry, diff, writeAudit } from '@/lib/audit'

/**
 * Audit hooks for everything except News (hooks/auditNews.ts). Each collection plugs these in;
 * the entries go through the one writer in lib/audit.
 */

type Doc = Record<string, unknown> & { id: number }
const skip = (req: PayloadRequest) => Boolean(req.context?.skipAudit)

/** One-way hash of the caller's network address (never the address itself). */
export function ipHashOf(headers: Headers | undefined | null): string | undefined {
  if (!headers) return undefined
  const ip = headers.get('x-real-ip') || headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (!ip) return undefined
  return createHash('sha256').update(`${ip}|${process.env.PAYLOAD_SECRET ?? ''}`).digest('hex').slice(0, 32)
}

// --- Content modules (Events, Places, Facilities, Map locations) ------------------------------

/**
 * create / edit / publish / unpublish / delete of a drafts-based record. When the Super Admin
 * works on a record assigned to staff, the assignment is kept as context (the actor is always
 * the Super Admin themself).
 */
/** True when nothing but the review state changed (submitted / changes requested). */
const diffOnlyReview = (previous: Doc | undefined, next: Doc) => {
  const changed = diff(previous, next)
  return Boolean(changed) && Object.keys(changed!).every((k) => k.startsWith('review'))
}

export function auditRecord(module: AuditModule, collection: string, titleField = 'name') {
  const title = (doc: Doc) => (typeof doc[titleField] === 'string' ? (doc[titleField] as string) : `#${doc.id}`)
  const assignment = (req: PayloadRequest, doc: Doc) => {
    const assigned = (doc.assignedTo as unknown[] | undefined) ?? []
    return isSuperAdmin(req.user) && assigned.length
      ? { assignedTo: assigned.map((a) => (typeof a === 'object' && a ? (a as { id: number }).id : a)), actingAs: 'Super Admin' }
      : null
  }
  const afterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
    if (skip(req)) return doc
    const wasLive = previousDoc?._status === 'published'
    const isLive = doc._status === 'published'
    let action: AuditAction = operation === 'create' ? 'record.created' : 'record.edited'
    if (operation === 'update' && isLive && !wasLive) action = 'record.published'
    if (operation === 'update' && wasLive && !isLive && !req.context?.savingDraft) action = 'record.unpublished'
    // Trash (spec §5): moving to and restoring from the Trash are updates in Payload.
    if (operation === 'update' && doc.deletedAt && !previousDoc?.deletedAt) action = 'record.trashed'
    if (operation === 'update' && !doc.deletedAt && previousDoc?.deletedAt) action = 'record.restored'
    // The review steps write their own entries (actions/contentReview.ts).
    if (operation === 'update' && diffOnlyReview(previousDoc, doc)) return doc
    await writeAudit(req.payload, req, {
      action,
      module,
      targetCollection: collection,
      recordId: doc.id,
      recordTitle: title(doc),
      result: `${doc._status ?? ''}${req.context?.savingDraft ? ' (draft saved)' : ''}`.trim(),
      changes: operation === 'update' ? diff(previousDoc, doc) : null,
      details: assignment(req, doc),
    })
    return doc
  }
  const afterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
    if (skip(req)) return doc
    await writeAudit(req.payload, req, {
      action: 'record.deleted',
      module,
      targetCollection: collection,
      recordId: doc.id,
      recordTitle: title(doc),
      details: assignment(req, doc),
    })
    return doc
  }
  return { afterChange, afterDelete }
}

// --- Media ---------------------------------------------------------------------------------------

export const auditMediaChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (skip(req)) return doc
  await writeAudit(req.payload, req, {
    action: operation === 'create' ? 'media.uploaded' : 'media.edited',
    module: 'media',
    targetCollection: 'media',
    recordId: doc.id,
    recordTitle: doc.filename,
    result: doc.mimeType,
    changes: operation === 'update' ? diff(previousDoc, doc, ['alt', 'caption', 'credit', 'filename']) : null,
  })
  return doc
}

export const auditMediaDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (skip(req)) return doc
  await writeAudit(req.payload, req, {
    action: 'media.deleted',
    module: 'media',
    targetCollection: 'media',
    recordId: doc.id,
    recordTitle: doc.filename,
  })
  return doc
}

// --- Staff and reporter accounts ----------------------------------------------------------------

/**
 * Payload removes the new password from the data before the after-save hooks run, so note here
 * (before saving) THAT the password changes — never its value.
 */
export const notePasswordChange: CollectionBeforeChangeHook = ({ data, operation, req }) => {
  if (operation === 'update' && data.password) req.context.passwordChanged = true
  return data
}

const ACCOUNT_DETAILS = ['name', 'lastName', 'email', 'coverageLocation', 'department', 'facility'] as const

/** Account entries stay in the request's transaction (they may link to the account being saved). */
type EntryBits = Omit<AuditEntry, 'module' | 'targetCollection' | 'recordId' | 'recordTitle'> & { module?: AuditModule }

const accountEntry = (req: PayloadRequest, doc: Doc, e: EntryBits) =>
  writeAudit(
    req.payload,
    req,
    { module: 'accounts', targetCollection: 'users', recordId: doc.id, recordTitle: `${doc.name ?? ''} <${doc.email ?? ''}>`, ...e },
    { sameTransaction: true },
  )

export const auditAccountChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (skip(req)) return doc
  if (operation === 'create') {
    await accountEntry(req, doc, { action: 'account.created', result: `${doc.role} · ${doc.accountStatus}` })
    return doc
  }
  if (req.context?.invitationAccepted) await accountEntry(req, doc, { action: 'account.invitation_accepted' })
  const changed = (k: string) => diff(previousDoc, doc, [k])
  const role = changed('role')
  if (role) await accountEntry(req, doc, { action: 'account.role_changed', changes: role, result: `${previousDoc?.role} → ${doc.role}` })
  const status = changed('accountStatus')
  if (status && !req.context?.invitationAccepted) {
    await accountEntry(req, doc, {
      action: 'account.status_changed',
      changes: status,
      result: `${previousDoc?.accountStatus} → ${doc.accountStatus}`,
      details: (doc.statusChange as { reason?: string } | undefined)?.reason ? { reason: (doc.statusChange as { reason: string }).reason } : null,
    })
  }
  const permissions = changed('permissions')
  if (permissions) await accountEntry(req, doc, { action: 'account.permissions_changed', changes: permissions })
  // The delegated "reset assigned users' passwords" permission and its list of accounts.
  const delegation = diff(previousDoc, doc, ['canResetPasswords', 'passwordResetTargets'])
  if (delegation) await accountEntry(req, doc, { action: 'account.permissions_changed', changes: delegation })
  const expiry = changed('accessExpiresAt')
  if (expiry) await accountEntry(req, doc, { action: 'account.expiry_changed', changes: expiry })
  const details = diff(previousDoc, doc, ACCOUNT_DETAILS)
  if (details) await accountEntry(req, doc, { action: 'account.updated', changes: details })
  if (req.context?.presetApplied) {
    await accountEntry(req, doc, { action: 'account.preset_applied', result: String(req.context.presetApplied) })
  }
  if (req.context?.passwordChanged) {
    // Who set it (never the password itself); every other session was ended.
    const setBy = String(req.context.passwordSetBy ?? 'self')
    await accountEntry(req, doc, {
      action: 'auth.password_changed',
      module: 'auth',
      result: setBy === 'self' ? 'Changed by the account owner' : setBy === 'delegate' ? 'Set by an assigned password manager' : 'Set by the Super Admin',
      details: { setBy, otherSessionsEnded: true },
    })
  }
  return doc
}

export const auditAccountDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (skip(req)) return doc
  await writeAudit(req.payload, req, {
    action: 'account.deleted',
    module: 'accounts',
    targetCollection: 'users',
    recordId: doc.id,
    recordTitle: `${doc.name ?? ''} <${doc.email ?? ''}>`,
  })
  return doc
}

// --- Residents ------------------------------------------------------------------------------------

const RESIDENT_PROFILE = ['name', 'lastName', 'mobile', 'ward', 'preferredLanguage', 'notificationPreferences', 'emailUpdates'] as const

const residentEntry = (req: PayloadRequest, doc: Doc, e: EntryBits) =>
  writeAudit(
    req.payload,
    req,
    { module: 'residents', targetCollection: 'residents', recordId: doc.id, recordTitle: String(doc.name ?? `#${doc.id}`), ...e },
    { sameTransaction: true },
  )

export const auditResidentChange: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (skip(req)) return doc
  if (operation === 'create') {
    // Registration comes from the website form (no signed-in user): the resident is the actor.
    await residentEntry(req, doc, {
      action: 'resident.registered',
      actor: req.user ? undefined : { type: 'resident', id: doc.id, label: `${doc.name} (resident)` },
    })
    return doc
  }
  const before = (previousDoc?.deletionRequest ?? {}) as { requestedAt?: string | null; decision?: string | null }
  const after = (doc.deletionRequest ?? {}) as { requestedAt?: string | null; decision?: string | null; decisionReason?: string | null }
  if (after.decision === 'approved' && before.decision !== 'approved') {
    // Personal details were just erased: record the decision only — no before/after values.
    await residentEntry(req, doc, { action: 'resident.deletion_approved', details: { reason: after.decisionReason } })
    return doc
  }
  if (after.decision === 'rejected' && before.decision !== 'rejected') {
    await residentEntry(req, doc, { action: 'resident.deletion_rejected', details: { reason: after.decisionReason } })
  } else if (after.requestedAt && after.requestedAt !== before.requestedAt) {
    await residentEntry(req, doc, { action: 'resident.deletion_requested' })
  } else if (before.requestedAt && !after.requestedAt) {
    await residentEntry(req, doc, { action: 'resident.deletion_cancelled' })
  }
  if (previousDoc?.accountStatus === 'pending-verification' && doc.accountStatus === 'active') {
    await residentEntry(req, doc, { action: 'resident.verified' })
  } else {
    const status = diff(previousDoc, doc, ['accountStatus'])
    if (status && !['deletion-requested'].includes(String(doc.accountStatus)) && previousDoc?.accountStatus !== 'deletion-requested') {
      await residentEntry(req, doc, {
        action: 'resident.status_changed',
        changes: status,
        result: `${previousDoc?.accountStatus} → ${doc.accountStatus}`,
        details: (doc.statusChange as { reason?: string } | undefined)?.reason ? { reason: (doc.statusChange as { reason: string }).reason } : null,
      })
    }
  }
  const email = diff(previousDoc, doc, ['email'])
  if (email) await residentEntry(req, doc, { action: 'resident.email_changed', changes: email })
  const pendingBefore = (previousDoc?.emailChange as { newEmail?: string | null } | undefined)?.newEmail
  const pendingAfter = (doc.emailChange as { newEmail?: string | null } | undefined)?.newEmail
  if (pendingAfter && pendingAfter !== pendingBefore) await residentEntry(req, doc, { action: 'resident.email_change_requested' })
  const profile = diff(previousDoc, doc, RESIDENT_PROFILE)
  if (profile) await residentEntry(req, doc, { action: 'resident.profile_updated', changes: profile })
  if (req.context?.passwordChanged) await residentEntry(req, doc, { action: 'auth.password_changed', module: 'auth' })
  return doc
}

// --- Signing in (Users and Residents) -----------------------------------------------------------

const authActor = (collection: string, user: { id: number; name?: string; email?: string }) =>
  collection === 'residents'
    ? { type: 'resident' as const, id: user.id, label: `${user.name || user.email} (resident)` }
    : { type: 'user' as const, id: user.id, label: user.name || user.email || `#${user.id}` }

export const auditLogin: CollectionAfterLoginHook = async ({ collection, req, user }) => {
  await writeAudit(
    req.payload,
    req,
    {
      action: 'auth.login',
      module: 'auth',
      targetCollection: collection.slug,
      recordId: user.id,
      recordTitle: user.email,
      actor: authActor(collection.slug, user),
      ipHash: ipHashOf(req.headers),
    },
    // The sign-in holds this account's row: stay in its transaction.
    { sameTransaction: true },
  )
  return user
}

export const auditLogout: CollectionAfterLogoutHook = async ({ collection, req }) => {
  const user = req.user as { id: number; name?: string; email?: string } | null
  if (user?.id) {
    await writeAudit(
      req.payload,
      req,
      { action: 'auth.logout', module: 'auth', targetCollection: collection.slug, recordId: user.id, recordTitle: user.email, actor: authActor(collection.slug, user) },
      { sameTransaction: true },
    )
  }
}

export const auditForgotPassword: CollectionAfterForgotPasswordHook = async ({ args, collection }) => {
  const req = args.req as PayloadRequest
  // The address as Payload looked it up (`Ravi@X.com` = `ravi@x.com`), so per-account limits count it once.
  const email = (args.data as { email?: string } | undefined)?.email?.trim().toLowerCase()
  if (!email || skip(req)) return
  await writeAudit(req.payload, req, {
    action: 'auth.password_reset_requested',
    module: 'auth',
    targetCollection: collection.slug,
    recordTitle: email,
    ipHash: ipHashOf(req.headers),
  })
}

/** Failed sign-ins through Payload's own login (the admin): REST errors on …/login. */
export const auditFailedAdminLogin: CollectionAfterErrorHook = async ({ collection, error, req }) => {
  const name = (error as { name?: string })?.name
  const path = (() => {
    try {
      return new URL(req.url ?? '', 'http://x').pathname
    } catch {
      return ''
    }
  })()
  if (!path.endsWith('/login') || !['AuthenticationError', 'LockedAuth', 'UnverifiedEmail', 'APIError'].includes(name ?? '')) return
  // Phase 1 (K7): a sign-in already refused by the network limit (auth/loginLimit.ts) checked no
  // password. Recording it would let anyone fill the Audit Log, and keep the limit closed for ever.
  if ((error as { status?: number })?.status === 429) return
  await writeAudit(req.payload, req, {
    action: 'auth.login_failed',
    module: 'auth',
    targetCollection: collection?.slug,
    recordTitle: (req.data as { email?: string } | undefined)?.email?.slice(0, 200) ?? null,
    result: name,
    ipHash: ipHashOf(req.headers),
  })
}

// --- Place suggestions (Phase 2, Stage 2.6) -------------------------------------------------------

/**
 * The office's review of a place suggestion: a status change is recorded with who made it. A change
 * to the internal notes is noted as having happened, never with the notes' text; the visitor's
 * name and contact details are never copied into the audit trail.
 */
export const auditSuggestionReview: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (skip(req) || operation !== 'update' || !previousDoc) return doc
  const statusChanged = previousDoc.status !== doc.status
  const notesChanged = (previousDoc.adminNotes ?? '') !== (doc.adminNotes ?? '')
  if (!statusChanged && !notesChanged) return doc
  await writeAudit(
    req.payload,
    req,
    {
      action: 'suggestion.reviewed',
      module: 'suggestions',
      targetCollection: 'content-submissions',
      recordId: doc.id,
      recordTitle: typeof doc.placeName === 'string' ? doc.placeName : `#${doc.id}`,
      changes: statusChanged ? { status: { from: previousDoc.status, to: doc.status } } : null,
      details: notesChanged ? { internalNotesChanged: true } : null,
    },
    { sameTransaction: true },
  )
  return doc
}
