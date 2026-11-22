/**
 * Resident Services (Phase 2): the ONE definition of the three services, their statuses and the
 * status changes each kind of person may make. Pure data and functions — no database — so the
 * same rules serve the collection hooks (admin, REST, Local API) and the website's actions, and can
 * be tested exhaustively.
 *
 * Wording shown to people (Kannada and English) is NOT here: it lives in the Resident Services
 * Texts global. Labels below are only for the admin's select fields.
 */

export const SUBMISSION_KINDS = [
  { value: 'panchayat_feedback', label: 'Panchayat feedback', prefix: 'FB', module: 'feedback', topic: 'feedback' },
  { value: 'project_suggestion', label: 'Project suggestion', prefix: 'PS', module: 'project-suggestions', topic: 'project' },
  { value: 'complaint', label: 'Complaint', prefix: 'CP', module: 'complaints', topic: 'complaint' },
] as const

export type SubmissionKind = (typeof SUBMISSION_KINDS)[number]['value']
/** Staff permission module that governs each kind (access/permissions.ts). */
export type SubmissionModule = (typeof SUBMISSION_KINDS)[number]['module']
export const SUBMISSION_MODULES = SUBMISSION_KINDS.map((k) => k.module) as readonly SubmissionModule[]

export const kindInfo = (kind: SubmissionKind) => SUBMISSION_KINDS.find((k) => k.value === kind)!
export const isSubmissionKind = (value: unknown): value is SubmissionKind =>
  SUBMISSION_KINDS.some((k) => k.value === value)

export const SUBMISSION_STATUSES = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'needs_information', label: 'Needs information' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In progress / Being looked into' },
  { value: 'resolved', label: 'Resolved / Responded' },
  { value: 'closed', label: 'Closed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
] as const

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number]['value']

/** Statuses in which a submission is still being handled (a resident may withdraw it). */
export const OPEN_STATUSES: readonly SubmissionStatus[] = ['submitted', 'under_review', 'needs_information', 'assigned', 'in_progress']
/** Nothing moves out of these. */
export const FINAL_STATUSES: readonly SubmissionStatus[] = ['closed', 'rejected', 'withdrawn']

/** Who is making a change. `system` = the server itself (e.g. the daily run), never a person. */
export type Actor = 'resident' | 'staff'

type Moves = Partial<Record<SubmissionStatus, Partial<Record<SubmissionStatus, readonly Actor[]>>>>

const S: readonly Actor[] = ['staff']
const R: readonly Actor[] = ['resident']
const SR: readonly Actor[] = ['staff', 'resident']

/** Feedback and project suggestions share most of their path (the plan's \"shorter path\"). */
const FEEDBACK: Moves = {
  submitted: { under_review: S, rejected: S, withdrawn: R },
  under_review: { needs_information: S, resolved: S, rejected: S, withdrawn: R },
  needs_information: { under_review: SR, withdrawn: R },
  resolved: { closed: S },
}

const PROJECT: Moves = {
  submitted: { under_review: S, rejected: S, withdrawn: R },
  under_review: { needs_information: S, in_progress: S, resolved: S, rejected: S, withdrawn: R },
  needs_information: { under_review: SR, withdrawn: R },
  in_progress: { needs_information: S, resolved: S, withdrawn: R },
  resolved: { closed: S },
}

/** Complaints: the approved diagram (plan, \"Status workflows\"). */
const COMPLAINT: Moves = {
  submitted: { under_review: S, rejected: S, withdrawn: R },
  under_review: { assigned: S, in_progress: S, needs_information: S, rejected: S, withdrawn: R },
  needs_information: { under_review: SR, withdrawn: R },
  assigned: { in_progress: S, needs_information: S, withdrawn: R },
  in_progress: { needs_information: S, resolved: S, withdrawn: R },
  // Resolved → Under review is the resident's reopen (with a reason, within the set period).
  resolved: { closed: S, under_review: R },
}

export const TRANSITIONS: Record<SubmissionKind, Moves> = {
  panchayat_feedback: FEEDBACK,
  project_suggestion: PROJECT,
  complaint: COMPLAINT,
}

/** Statuses a kind uses at all. */
export const statusesFor = (kind: SubmissionKind): SubmissionStatus[] => {
  const used = new Set<SubmissionStatus>(['submitted'])
  for (const [from, tos] of Object.entries(TRANSITIONS[kind])) {
    used.add(from as SubmissionStatus)
    for (const to of Object.keys(tos ?? {})) used.add(to as SubmissionStatus)
  }
  return SUBMISSION_STATUSES.map((s) => s.value).filter((s) => used.has(s))
}

export const canMove = (kind: SubmissionKind, from: SubmissionStatus, to: SubmissionStatus, actor: Actor): boolean =>
  Boolean(TRANSITIONS[kind]?.[from]?.[to]?.includes(actor))

/** A resident's reopen: Resolved → Under review (complaints only). */
export const isReopen = (kind: SubmissionKind, from: SubmissionStatus, to: SubmissionStatus) =>
  kind === 'complaint' && from === 'resolved' && to === 'under_review'

/**
 * Staff need PUBLISH for anything the resident sees as an outcome (resolve, close, reject) and for
 * resident-facing replies; EDIT for the working steps (review, assign, ask for information,
 * in progress) and for internal notes. Decision D4.
 */
export const PUBLISH_STATUSES: readonly SubmissionStatus[] = ['resolved', 'closed', 'rejected']
export const staffActionFor = (to: SubmissionStatus): 'edit' | 'publish' =>
  PUBLISH_STATUSES.includes(to) ? 'publish' : 'edit'

/** Why a submission may be rejected (D10). Negative opinion is deliberately not a reason. */
export const REJECTION_REASONS = [
  { value: 'duplicate', label: 'Duplicate of an earlier submission' },
  { value: 'abusive', label: 'Abusive or threatening language' },
  { value: 'not_panchayat', label: 'Not about the Panchayat or its work' },
  { value: 'other', label: 'Other (explain below)' },
] as const
export type RejectionReason = (typeof REJECTION_REASONS)[number]['value']

/** Project suggestion: what the resident is raising (D3: the project itself is text for now). */
export const PROJECT_ISSUE_TYPES = [
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'delay', label: 'Delay' },
  { value: 'quality', label: 'Quality concern' },
  { value: 'other', label: 'Other issue' },
] as const

export const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
] as const

/** Kinds of entries in a submission's history (Submission Updates, D1). */
export const UPDATE_TYPES = [
  { value: 'reply', label: 'Reply to the resident', visibility: 'resident', by: 'staff' },
  { value: 'resident_message', label: 'Information from the resident', visibility: 'resident', by: 'resident' },
  { value: 'internal_note', label: 'Internal note', visibility: 'internal', by: 'staff' },
  { value: 'status_change', label: 'Status changed', visibility: 'resident', by: 'system' },
  { value: 'assignment', label: 'Assignment changed', visibility: 'internal', by: 'system' },
  { value: 'reopen', label: 'Reopened by the resident', visibility: 'resident', by: 'system' },
  { value: 'withdrawal', label: 'Withdrawn by the resident', visibility: 'resident', by: 'system' },
  { value: 'rating', label: 'Resolution rated', visibility: 'resident', by: 'system' },
] as const
export type UpdateType = (typeof UPDATE_TYPES)[number]['value']
export const updateTypeInfo = (type: UpdateType) => UPDATE_TYPES.find((t) => t.value === type)!

/** Text limits (characters). */
export const LIMITS = {
  title: { min: 5, max: 120 },
  description: { min: 10, max: 3000 },
  message: { min: 1, max: 3000 },
  projectName: { min: 3, max: 120 },
  projectPlace: { max: 120 },
  reason: { max: 1000 },
  ratingComment: { max: 1000 },
} as const

/** The reference people quote: FB-2026-000123 (prefix, year, record number). D6. */
export const referenceFor = (kind: SubmissionKind, id: number, createdAt: string | Date) =>
  `${kindInfo(kind).prefix}-${new Date(createdAt).getUTCFullYear()}-${String(id).padStart(6, '0')}`

/**
 * The text key (Resident Services Texts → Status labels) for a status as residents should see it:
 * a project suggestion is "Being looked into" rather than "In progress", and feedback or a project
 * suggestion is "Responded" rather than "Resolved".
 */
export function statusTextKey(kind: SubmissionKind, status: SubmissionStatus) {
  switch (status) {
    case 'under_review':
      return 'underReview'
    case 'needs_information':
      return 'needsInformation'
    case 'in_progress':
      return kind === 'project_suggestion' ? 'beingLookedInto' : 'inProgress'
    case 'resolved':
      return kind === 'complaint' ? 'resolved' : 'responded'
    default:
      return status
  }
}

/** The text key (Resident Services Texts → Service names) for a kind. */
export const kindTextKey = (kind: SubmissionKind) =>
  kind === 'panchayat_feedback' ? 'panchayatFeedback' : kind === 'project_suggestion' ? 'projectSuggestion' : 'complaint'

/** The resident's own page for a submission. */
export const submissionPath = (locale: string, reference: string) => `/${locale}/resident/submissions/${encodeURIComponent(reference)}`

// --- Complaints: deadlines and overdue (D7, D8) --------------------------------------------------

const DAY_MS = 86_400_000

/**
 * Response and resolution deadlines from the category's settings (days, set by the Super Admin;
 * empty = no deadline — no statutory period is assumed). Counted in whole days from `from`.
 */
export function deadlinesFrom(
  from: Date,
  category: { respondWithinDays?: number | null; resolveWithinDays?: number | null } | null | undefined,
) {
  const at = (days?: number | null) =>
    typeof days === 'number' && Number.isFinite(days) && days > 0 ? new Date(from.getTime() + Math.round(days) * DAY_MS).toISOString() : null
  return { responseDueAt: at(category?.respondWithinDays), resolutionDueAt: at(category?.resolveWithinDays) }
}

/** Open statuses in which the Panchayat (not the resident) is expected to act. */
const PANCHAYAT_TURN: readonly SubmissionStatus[] = ['submitted', 'under_review', 'assigned', 'in_progress']

/**
 * Overdue: still the Panchayat's turn, and either no reply by the response deadline or not
 * resolved by the resolution deadline. While waiting for the resident's information it is not
 * overdue (the Panchayat cannot act); resolved and final complaints never are.
 */
export function isOverdue(
  c: { status?: string | null; responseDueAt?: string | null; resolutionDueAt?: string | null; lastResponseAt?: string | null },
  now: Date = new Date(),
): boolean {
  if (!PANCHAYAT_TURN.includes(c.status as SubmissionStatus)) return false
  const passed = (iso?: string | null) => Boolean(iso) && new Date(iso!).getTime() < now.getTime()
  return (passed(c.responseDueAt) && !c.lastResponseAt) || passed(c.resolutionDueAt)
}

/** A resolved complaint closes itself once the reopen period has ended. */
export const reopenPeriodOver = (resolvedAt: string | null | undefined, reopenWithinDays: number, now: Date = new Date()) =>
  Boolean(resolvedAt) && now.getTime() - new Date(resolvedAt!).getTime() > reopenWithinDays * DAY_MS
