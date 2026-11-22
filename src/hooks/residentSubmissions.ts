import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionAfterDeleteHook,
  type CollectionBeforeChangeHook,
  type PayloadRequest,
} from 'payload'

import { can } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { RESIDENT_SERVICE_ACTION, residentActionOf, SYSTEM_UPDATE } from '@/access/submissions'
import { isResident } from '@/collections/Residents'
import { writeAudit, type AuditEntry } from '@/lib/audit'
import { eventForStatus, notifySubmission } from '@/lib/residentServices/notices'
import {
  type Actor,
  canMove,
  deadlinesFrom,
  isReopen,
  isSubmissionKind,
  kindInfo,
  LIMITS,
  referenceFor,
  type SubmissionKind,
  type SubmissionStatus,
  staffActionFor,
  type UpdateType,
  updateTypeInfo,
} from '@/lib/residentServices/workflow'

/**
 * Server rules for Resident Submissions and their history (Submission Updates). They run for every
 * path — the admin, REST, the Local API and the website's actions — so the rules cannot be skipped.
 *
 * Privacy: audit entries name the submission by its REFERENCE, never by the resident's title or
 * text, and record only non-private changes (status, assignment, priority, dates).
 */

type Doc = Record<string, unknown> & { id: number }

const idOf = (value: unknown): number | null =>
  typeof value === 'number' ? value : value && typeof value === 'object' ? ((value as { id?: number }).id ?? null) : null

const fail = (message: string, status = 400): never => {
  throw new APIError(message, status, undefined, true)
}

/** Payload's own "who is this" for history entries. */
function author(req: PayloadRequest) {
  const user = req.user as { id?: number; name?: string; email?: string; collection?: string } | null | undefined
  if (!user?.id) return { authorLabel: 'System' }
  const label = user.name || user.email || `#${user.id}`
  return isResident(user as never)
    ? { authorResident: user.id, authorLabel: `${label} (resident)` }
    : { authorUser: user.id, authorLabel: label }
}

/** Settings the Super Admin controls (Site Settings → Resident Services). */
async function serviceSettings(req: PayloadRequest) {
  const settings = (await req.payload.findGlobal({ slug: 'site-settings', depth: 0, req }).catch(() => null)) as
    | { residentServices?: { reopenWithinDays?: number | null; maxReopens?: number | null } }
    | null
  return {
    reopenWithinDays: settings?.residentServices?.reopenWithinDays ?? 30,
    maxReopens: settings?.residentServices?.maxReopens ?? 2,
  }
}

const trimmed = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Fields staff work with (Edit permission); never the resident's own words. */
const WORK_FIELDS = ['category', 'priority', 'assignedDepartment', 'assignedTo', 'responseDueAt', 'resolutionDueAt'] as const
const same = (a: unknown, b: unknown) => JSON.stringify(idOf(a) ?? a ?? null) === JSON.stringify(idOf(b) ?? b ?? null)

/** Per-request memo of what changed, keyed by record (nested operations share `req.context`). */
const memoKey = (id: number) => `submissionChange:${id}`
type Memo = {
  from?: SubmissionStatus
  to?: SubmissionStatus
  reason?: string
  assignment?: boolean
  rated?: boolean
  /** Staff working fields that really changed, with their values (worked out before saving). */
  worked?: Record<string, { from: unknown; to: unknown }>
}

/** The category must exist, be active and be meant for this service (the admin's filter is not a check). */
type Category = {
  status?: string
  usedFor?: string[] | null
  department?: unknown
  respondWithinDays?: number | null
  resolveWithinDays?: number | null
}

async function assertCategoryFits(req: PayloadRequest, value: unknown, kind: SubmissionKind): Promise<Category> {
  const id = idOf(value)
  if (!id) fail('Choose a category.')
  const category = (await req.payload
    .findByID({ collection: 'complaint-categories', id: id!, depth: 0, overrideAccess: true, req })
    .catch(() => null)) as Category | null
  const wanted = kind === 'panchayat_feedback' ? 'feedback' : 'complaint'
  if (!category || category.status !== 'active' || !(category.usedFor ?? []).includes(wanted)) fail('Choose a category from the list.')
  return category!
}

// --- Resident Submissions: before saving ------------------------------------------------------------

export const prepareSubmission: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  if (operation === 'create') {
    // The owner is ALWAYS the signed-in resident (never a value sent with the form).
    if (isResident(req.user)) data.resident = (req.user as { id: number }).id
    if (!idOf(data.resident)) fail('A submission must belong to a resident.')
    if (!isSubmissionKind(data.kind)) fail('Choose the kind of submission.')
    const kind = data.kind as SubmissionKind
    // A new submission always starts clean: nothing staff-only or server-only from the sender.
    Object.assign(data, {
      status: 'submitted',
      reference: null,
      priority: kind === 'complaint' ? 'normal' : null,
      assignedDepartment: null,
      assignedTo: null,
      responseDueAt: null,
      resolutionDueAt: null,
      overdue: false,
      lastResponseAt: null,
      resolvedAt: null,
      closedAt: null,
      anonymisedAt: null,
      reopenCount: 0,
      rating: null,
      outcome: null,
      ratingComment: null,
      rejectionReason: null,
      rejectionNote: null,
      senderHash: typeof req.context?.senderHash === 'string' ? req.context.senderHash : null,
    })
    if (kind === 'project_suggestion') {
      data.category = null
      if (!trimmed(data.projectName)) fail('Name the development project.')
      if (!data.issueType) fail('Choose what the suggestion is about.')
    } else {
      data.projectName = null
      data.projectPlace = null
      data.issueType = null
      const category = await assertCategoryFits(req, data.category, kind)
      if (kind === 'complaint') {
        // Routing (2.4): the category's default department receives it, and its deadlines start now.
        Object.assign(data, { assignedDepartment: idOf(category.department), ...deadlinesFrom(new Date(), category) })
      }
    }
    return data
  }

  // --- update ---
  const kind = originalDoc.kind as SubmissionKind
  const user = req.user
  const resident = isResident(user)
  const staff = Boolean(user) && !resident
  const memo: Memo = {}

  // Staff working fields need Edit in this kind's module.
  if (staff && !isSuperAdmin(user as never) && WORK_FIELDS.some((f) => f in data && !same(data[f], originalDoc[f]))) {
    if (!can(user, kindInfo(kind).module, 'edit')) fail('You do not have permission to change this submission.', 403)
  }
  if ('category' in data && !same(data.category, originalDoc.category) && kind !== 'project_suggestion') {
    await assertCategoryFits(req, data.category, kind)
  }
  memo.assignment = ['assignedDepartment', 'assignedTo'].some((f) => f in data && !same(data[f], originalDoc[f]))
  // Recorded from the full record here: after saving, the copy a resident gets back has these
  // fields hidden, which would look like changes.
  const worked = ['category', 'priority', 'responseDueAt', 'resolutionDueAt'].filter((f) => f in data && !same(data[f], originalDoc[f]))
  if (worked.length) {
    memo.worked = Object.fromEntries(worked.map((f) => [f, { from: idOf(originalDoc[f]) ?? originalDoc[f] ?? null, to: idOf(data[f]) ?? data[f] ?? null }]))
  }

  // Rating: only the resident, through the website's action, once per resolution.
  if ('rating' in data && !same(data.rating, originalDoc.rating)) {
    if (!(resident && residentActionOf(req) === 'rate')) fail('Only the resident can rate the resolution.', 403)
    if (originalDoc.status !== 'resolved' || originalDoc.rating) fail('This resolution cannot be rated now.')
    const rating = Number(data.rating)
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail('Choose a rating from 1 to 5.')
    if (!data.outcome) fail('Say whether the problem was fully, partially or not resolved.')
    memo.rated = true
  }

  const from = originalDoc.status as SubmissionStatus
  const to = (data.status ?? from) as SubmissionStatus
  // A resident's action must do what it says (no "empty" saves through an action).
  if (resident) {
    const action = residentActionOf(req)
    if (action === 'rate' ? !memo.rated : to === from) fail('Nothing to change.', 400)
  }
  if (to !== from) {
    const actor: Actor | null = resident ? 'resident' : staff ? 'staff' : null
    const allowed = actor ? canMove(kind, from, to, actor) : canMove(kind, from, to, 'staff') || canMove(kind, from, to, 'resident')
    if (!allowed) fail('This status change is not allowed.')
    if (actor === 'staff' && !can(user, kindInfo(kind).module, staffActionFor(to))) {
      fail('You do not have permission to make this change.', 403)
    }
    if (actor === 'resident') {
      const action = residentActionOf(req)
      const expected = to === 'withdrawn' ? 'withdraw' : isReopen(kind, from, to) ? 'reopen' : 'reply'
      if (action !== expected) fail('This change can only be made from your submission page.', 403)
    }
    const reason = trimmed(req.context?.reason).slice(0, LIMITS.reason.max)
    if (to === 'rejected') {
      const why = data.rejectionReason ?? originalDoc.rejectionReason
      if (!why) fail('Choose why this is being rejected.')
      if (why === 'other' && !trimmed(data.rejectionNote ?? originalDoc.rejectionNote)) fail('Explain the reason for rejecting.')
    }
    if (to === 'resolved' && !originalDoc.lastResponseAt) fail('Send a reply to the resident before marking this resolved.')
    if (to === 'assigned' && !idOf(data.assignedDepartment ?? originalDoc.assignedDepartment) && !idOf(data.assignedTo ?? originalDoc.assignedTo)) {
      fail('Choose a department or a person to assign this to.')
    }
    if (isReopen(kind, from, to)) {
      if (!reason) fail('Give a reason for reopening.')
      const { reopenWithinDays, maxReopens } = await serviceSettings(req)
      const resolvedAt = originalDoc.resolvedAt ? new Date(originalDoc.resolvedAt as string).getTime() : 0
      if (Date.now() - resolvedAt > reopenWithinDays * 86_400_000) fail('The period for reopening this complaint has ended.')
      if (Number(originalDoc.reopenCount ?? 0) >= maxReopens) fail('This complaint cannot be reopened again.')
      Object.assign(data, { reopenCount: Number(originalDoc.reopenCount ?? 0) + 1, resolvedAt: null, rating: null, outcome: null, ratingComment: null })
    }
    const now = new Date().toISOString()
    if (to === 'resolved') data.resolvedAt = now
    if (to === 'closed' || to === 'rejected' || to === 'withdrawn') data.closedAt = now
    // Resolved or final: no longer overdue (the daily check re-flags reopened ones if late).
    if (to === 'resolved' || to === 'closed' || to === 'rejected' || to === 'withdrawn') data.overdue = false
    Object.assign(memo, { from, to, reason: reason || undefined })
  }
  req.context[memoKey(originalDoc.id)] = memo
  return data
}

// --- Resident Submissions: after saving --------------------------------------------------------------

/**
 * Run `work` with a context flag set, then restore it. Nested operations share `req.context`, so a
 * flag left behind would wrongly apply to everything else in the same request.
 */
async function withFlag<T>(req: PayloadRequest, key: string, value: unknown, work: () => Promise<T>): Promise<T> {
  const had = Object.prototype.hasOwnProperty.call(req.context, key)
  const before = req.context[key]
  req.context[key] = value
  try {
    return await work()
  } finally {
    if (had) req.context[key] = before
    else delete req.context[key]
  }
}

async function addHistory(req: PayloadRequest, submission: Doc, type: UpdateType, extra: Record<string, unknown> = {}) {
  return withFlag(req, SYSTEM_UPDATE, true, () =>
    req.payload.create({
      collection: 'submission-updates',
      data: { submission: submission.id, type, ...extra } as never,
      overrideAccess: true,
      req,
    }),
  )
}

const audit = (req: PayloadRequest, doc: Doc, entry: Omit<AuditEntry, 'module' | 'targetCollection' | 'recordId' | 'recordTitle'>) =>
  writeAudit(req.payload, req, {
    module: kindInfo(doc.kind as SubmissionKind).module,
    targetCollection: 'resident-submissions',
    recordId: doc.id,
    recordTitle: (doc.reference as string) ?? `#${doc.id}`,
    ...entry,
  })

export const afterSubmissionChange: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation === 'create') {
    const reference = referenceFor(doc.kind as SubmissionKind, doc.id, doc.createdAt as string)
    await req.payload.db.updateOne({ collection: 'resident-submissions', id: doc.id, data: { reference }, req, returning: false })
    doc.reference = reference
    await audit(req, doc, { action: 'submission.created', result: 'submitted' })
    await notifySubmission(req, doc, 'received', 'received')
    return doc
  }
  const memo = (req.context[memoKey(doc.id)] ?? {}) as Memo
  delete req.context[memoKey(doc.id)]

  if (memo.from && memo.to) {
    const reopen = isReopen(doc.kind as SubmissionKind, memo.from, memo.to)
    const type: UpdateType = memo.to === 'withdrawn' ? 'withdrawal' : reopen ? 'reopen' : 'status_change'
    const entry = await addHistory(req, doc, type, { fromStatus: memo.from, toStatus: memo.to, message: memo.reason ?? null })
    const event = eventForStatus(doc.kind as SubmissionKind, memo.to, reopen)
    if (event) await notifySubmission(req, doc, event, `status:${entry.id}`, memo.to)
    await audit(req, doc, {
      action: memo.to === 'withdrawn' ? 'submission.withdrawn' : reopen ? 'submission.reopened' : 'submission.status_changed',
      result: `${memo.from} → ${memo.to}`,
      details: memo.to === 'rejected' ? { rejectionReason: doc.rejectionReason } : null,
    })
  }
  if (memo.assignment) {
    await addHistory(req, doc, 'assignment')
    await audit(req, doc, {
      action: 'submission.assigned',
      details: { assignedDepartment: idOf(doc.assignedDepartment), assignedTo: idOf(doc.assignedTo) },
    })
  }
  if (memo.rated) {
    await addHistory(req, doc, 'rating')
    await audit(req, doc, { action: 'submission.rated', result: `${doc.rating}/5 · ${doc.outcome}` })
  }
  if (memo.worked) await audit(req, doc, { action: 'submission.updated', changes: memo.worked })
  return doc
}

export const afterSubmissionDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  await audit(req, doc as Doc, { action: 'submission.deleted', result: String(doc.status ?? '') })
  return doc
}

// --- Submission Updates (history) ------------------------------------------------------------------

export const prepareUpdate: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== 'create') return data
  const submissionId = idOf(data.submission)
  if (!submissionId) fail('An update must belong to a submission.')
  const submission = (await req.payload.findByID({
    collection: 'resident-submissions',
    id: submissionId!,
    depth: 0,
    overrideAccess: true,
    req,
  })) as unknown as Doc
  const kind = submission.kind as SubmissionKind
  const type = data.type as UpdateType
  const info = UPDATE_TYPE(type)
  const system = req.context?.[SYSTEM_UPDATE] === true
  const user = req.user

  if (!system) {
    if (info.by === 'system') fail('This kind of entry is written by the system.', 403)
    if (isResident(user)) {
      // A resident answers a request for information on their own submission, from the website.
      if (type !== 'resident_message' || residentActionOf(req) !== 'reply') fail('Not allowed.', 403)
      if (idOf(submission.resident) !== (user as { id: number }).id) fail('Not allowed.', 403)
      if (submission.status !== 'needs_information') fail('This submission is not waiting for information.')
    } else {
      if (type === 'resident_message') fail('Only the resident can add their information.', 403)
      const need = type === 'reply' ? 'publish' : 'edit'
      if (!can(user, kindInfo(kind).module, need)) fail('You do not have permission to add this.', 403)
      // The record must be within the staff member's scope (assigned / department).
      const visible = await req.payload.count({
        collection: 'resident-submissions',
        where: { id: { equals: submission.id } },
        overrideAccess: false,
        user,
        req,
      })
      if (!visible.totalDocs) fail('You do not have permission to add this.', 403)
      if (type === 'reply' && submission.status === 'withdrawn') fail('This submission was withdrawn.')
    }
    const message = trimmed(data.message)
    if (!message) fail('Write a message.')
    if (message.length > LIMITS.message.max) fail(`Keep the message under ${LIMITS.message.max} characters.`)
    data.message = message
  }

  Object.assign(data, {
    resident: idOf(submission.resident),
    kind,
    visibility: info.visibility,
    ...author(req),
  })
  return data
}

const UPDATE_TYPE = (type: UpdateType) => {
  try {
    return updateTypeInfo(type)
  } catch {
    return fail('Unknown kind of entry.') as never
  }
}

export const afterUpdateCreate: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create' || req.context?.[SYSTEM_UPDATE] === true) return doc
  const submissionId = idOf(doc.submission)!
  if (doc.type === 'reply') {
    await req.payload.db.updateOne({
      collection: 'resident-submissions',
      id: submissionId,
      data: { lastResponseAt: new Date().toISOString() },
      req,
      returning: false,
    })
  }
  const submission = (await req.payload.findByID({ collection: 'resident-submissions', id: submissionId, depth: 0, overrideAccess: true, req })) as unknown as Doc
  // The resident's answer sends the submission back for review (Needs information → Under review).
  if (doc.type === 'resident_message' && submission.status === 'needs_information') {
    await withFlag(req, RESIDENT_SERVICE_ACTION, 'reply', () =>
      req.payload.update({
        collection: 'resident-submissions',
        id: submissionId,
        data: { status: 'under_review' },
        overrideAccess: true,
        req,
      }),
    )
  }
  const action = doc.type === 'reply' ? 'submission.replied' : doc.type === 'internal_note' ? 'submission.note_added' : 'submission.info_provided'
  await audit(req, submission, { action })
  if (doc.type === 'reply') await notifySubmission(req, submission as never, 'replied', `reply:${doc.id}`)
  return doc
}

export const afterUpdateDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const submission = await req.payload
    .findByID({ collection: 'resident-submissions', id: idOf(doc.submission)!, depth: 0, overrideAccess: true, req })
    .catch(() => null)
  if (submission) await audit(req, submission as unknown as Doc, { action: 'submission.update_deleted', result: String(doc.type) })
  return doc
}
