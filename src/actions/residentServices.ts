'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { after } from 'next/server'

import { RESIDENT_SERVICE_ACTION } from '@/access/submissions'
import { getPayloadClient, getSignedInResident } from '@/auth/residentSession'
import { notifyOffice, submissionNotice } from '@/email/officeNotices'
import { ipHashOf } from '@/hooks/auditTrail'
import { isLocale } from '@/i18n/config'
import { checkText, cleanLine, cleanText, RATE_LIMITS } from '@/lib/residentServices/validation'
import { kindInfo, LIMITS, PROJECT_ISSUE_TYPES, submissionPath, type SubmissionKind } from '@/lib/residentServices/workflow'
import type { AccountFormState, AccountMessage, FieldErrors } from '@/utilities/accountForms'
import { hasErrors } from '@/utilities/accountForms'

/**
 * The resident's own Resident Services actions (Phase 2). Every action:
 * - finds the resident from the session on the server, never from the form (signed out,
 *   suspended or deleted → refused);
 * - acts WITH access control as that resident, setting the context flag that only these actions
 *   can set (a direct API call cannot), so the collection's own rules and hooks run too;
 * - checks and limits what was typed, and how often;
 * - answers with message codes; the words come from the CMS in the page's language.
 */

const fail = (message: AccountMessage, fields?: FieldErrors): AccountFormState => ({ status: 'error', message, ...(fields && { fields }) })
const str = (form: FormData, name: string) => {
  const v = form.get(name)
  return typeof v === 'string' ? v : ''
}
const refresh = () => revalidatePath('/[locale]/resident', 'layout')
const localeOf = (form: FormData) => {
  const l = str(form, 'language')
  return isLocale(l) ? l : 'kn'
}
const hourAgo = () => new Date(Date.now() - 3_600_000).toISOString()
const dayAgo = () => new Date(Date.now() - 86_400_000).toISOString()

async function context() {
  const resident = await getSignedInResident()
  if (!resident) return null
  const payload = await getPayloadClient()
  const as = (action: string, extra: Record<string, unknown> = {}) => ({
    overrideAccess: false as const,
    user: { ...resident, collection: 'residents' } as never,
    context: { [RESIDENT_SERVICE_ACTION]: action, ...extra },
  })
  return { resident, payload, as }
}

/** A rule broken inside the collection (status changed meanwhile, category withdrawn…). */
const messageOf = (err: unknown): AccountMessage => {
  const text = String((err as { message?: string })?.message ?? '')
  if (/category/i.test(text)) return 'categoryInvalid'
  const status = (err as { status?: number })?.status
  return status === 400 || status === 403 || status === 404 ? 'notAllowed' : 'error'
}

/** The resident's own submission by its reference (their access rules: someone else's is not found). */
async function ownSubmission(ctx: NonNullable<Awaited<ReturnType<typeof context>>>, reference: string) {
  if (!/^[A-Z]{2}-\d{4}-\d{6,}$/.test(reference)) return null
  const found = await ctx.payload.find({
    collection: 'resident-submissions',
    where: { reference: { equals: reference } },
    limit: 1,
    depth: 0,
    overrideAccess: false,
    user: { ...ctx.resident, collection: 'residents' } as never,
  })
  return found.docs[0] ?? null
}

/** Send feedback, a project suggestion or a complaint (the form says which; 2.2 opens feedback). */
async function send(kind: SubmissionKind, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const title = cleanLine(str(form, 'title'))
  const description = cleanText(str(form, 'description'))
  const category = Number(str(form, 'category'))
  const errors: FieldErrors = {}
  const titleProblem = checkText(title, LIMITS.title)
  if (titleProblem) errors.title = titleProblem
  const descriptionProblem = checkText(description, LIMITS.description)
  if (descriptionProblem) errors.description = descriptionProblem
  if (kind !== 'project_suggestion' && !(Number.isInteger(category) && category > 0)) errors.category = 'categoryInvalid'
  // Project suggestions name the project in words (no Development Projects module yet).
  const projectName = cleanLine(str(form, 'projectName'))
  const projectPlace = cleanLine(str(form, 'projectPlace'))
  const issueType = str(form, 'issueType')
  if (kind === 'project_suggestion') {
    const nameProblem = checkText(projectName, LIMITS.projectName)
    if (nameProblem) errors.projectName = nameProblem
    const placeProblem = checkText(projectPlace, LIMITS.projectPlace, false)
    if (placeProblem) errors.projectPlace = placeProblem
    if (!PROJECT_ISSUE_TYPES.some((t) => t.value === issueType)) errors.issueType = 'required'
  }
  if (hasErrors(errors)) return fail('invalid', errors)

  const { payload } = ctx
  const senderHash = ipHashOf(await headers())
  const [mine, network, all] = await Promise.all([
    payload.count({ collection: 'resident-submissions', where: { and: [{ resident: { equals: ctx.resident.id } }, { createdAt: { greater_than: dayAgo() } }] }, overrideAccess: true }),
    senderHash
      ? payload.count({ collection: 'resident-submissions', where: { and: [{ senderHash: { equals: senderHash } }, { createdAt: { greater_than: hourAgo() } }] }, overrideAccess: true })
      : Promise.resolve({ totalDocs: 0 }),
    payload.count({ collection: 'resident-submissions', where: { createdAt: { greater_than: hourAgo() } }, overrideAccess: true }),
  ])
  if (
    mine.totalDocs >= RATE_LIMITS.perResidentPerDay ||
    network.totalDocs >= RATE_LIMITS.perNetworkPerHour ||
    all.totalDocs >= RATE_LIMITS.siteWidePerHour
  ) {
    return fail('rateLimited')
  }
  const language = str(form, 'language')
  try {
    const created = await payload.create({
      collection: 'resident-submissions',
      data: {
        kind,
        title,
        description,
        ...(kind !== 'project_suggestion' && { category }),
        ...(kind === 'project_suggestion' && { projectName, projectPlace: projectPlace || null, issueType }),
        language: isLocale(language) ? language : 'kn',
      } as never,
      ...ctx.as('create', { senderHash }),
    })
    const reference = String(created.reference ?? '')
    after(() =>
      notifyOffice(payload, submissionNotice({ id: created.id, reference, kindLabel: kindInfo(kind).label })),
    )
    refresh()
    return { status: 'ok', message: 'submissionSent', detail: reference }
  } catch (err) {
    const code = messageOf(err)
    return code === 'categoryInvalid' ? fail('invalid', { category: code }) : fail(code)
  }
}

export async function sendFeedback(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  return send('panchayat_feedback', form)
}

export async function sendProjectSuggestion(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  return send('project_suggestion', form)
}

export async function sendComplaint(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  return send('complaint', form)
}

/**
 * Reopen a resolved complaint (a reason is required). The period and the maximum number of reopens
 * are checked again by the collection itself.
 */
export async function reopenComplaint(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const reason = cleanText(str(form, 'reason'))
  const problem = checkText(reason, { min: 5, max: LIMITS.reason.max })
  if (problem) return fail('invalid', { reason: problem })
  const submission = await ownSubmission(ctx, str(form, 'reference'))
  if (!submission || submission.kind !== 'complaint' || submission.status !== 'resolved') return fail('notAllowed')
  try {
    await ctx.payload.update({
      collection: 'resident-submissions',
      id: submission.id,
      data: { status: 'under_review' } as never,
      ...ctx.as('reopen', { reason }),
    })
  } catch (err) {
    return fail(messageOf(err))
  }
  refresh()
  redirect(`${submissionPath(localeOf(form), submission.reference ?? '')}?done=reopened`)
}

/** Rate a resolved complaint: 1–5, fully / partially / not resolved, an optional comment. */
export async function rateResolution(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const rating = Number(str(form, 'rating'))
  const outcome = str(form, 'outcome')
  const comment = cleanText(str(form, 'ratingComment'))
  const errors: FieldErrors = {}
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'required'
  if (!['fully', 'partially', 'not'].includes(outcome)) errors.outcome = 'required'
  const commentProblem = checkText(comment, { max: LIMITS.ratingComment.max }, false)
  if (commentProblem) errors.ratingComment = commentProblem
  if (hasErrors(errors)) return fail('invalid', errors)
  const submission = await ownSubmission(ctx, str(form, 'reference'))
  if (!submission || submission.kind !== 'complaint' || submission.status !== 'resolved' || submission.rating) return fail('notAllowed')
  try {
    await ctx.payload.update({
      collection: 'resident-submissions',
      id: submission.id,
      data: { rating, outcome, ratingComment: comment || null } as never,
      ...ctx.as('rate'),
    })
  } catch (err) {
    return fail(messageOf(err))
  }
  refresh()
  redirect(`${submissionPath(localeOf(form), submission.reference ?? '')}?done=rated`)
}

/** Answer a request for more information (the submission returns to review). */
export async function provideInformation(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const message = cleanText(str(form, 'message'))
  const problem = checkText(message, { min: LIMITS.message.min, max: LIMITS.message.max })
  if (problem) return fail('invalid', { message: problem })
  const submission = await ownSubmission(ctx, str(form, 'reference'))
  if (!submission || submission.status !== 'needs_information') return fail('notAllowed')
  const recent = await ctx.payload.count({
    collection: 'submission-updates',
    where: { and: [{ authorResident: { equals: ctx.resident.id } }, { createdAt: { greater_than: hourAgo() } }] },
    overrideAccess: true,
  })
  if (recent.totalDocs >= RATE_LIMITS.repliesPerResidentPerHour) return fail('rateLimited')
  try {
    await ctx.payload.create({
      collection: 'submission-updates',
      data: { submission: submission.id, type: 'resident_message', message } as never,
      ...ctx.as('reply'),
    })
  } catch (err) {
    return fail(messageOf(err))
  }
  refresh()
  // Back to the page with a confirmation on top: the answer form itself goes away (the
  // submission is under review again).
  redirect(`${submissionPath(localeOf(form), submission.reference ?? '')}?done=infoSent`)
}

/** Withdraw an open submission (optional reason). */
export async function withdrawSubmission(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const reason = cleanText(str(form, 'reason'))
  const problem = checkText(reason, { max: LIMITS.reason.max }, false)
  if (problem) return fail('invalid', { reason: problem })
  const submission = await ownSubmission(ctx, str(form, 'reference'))
  if (!submission) return fail('notAllowed')
  try {
    await ctx.payload.update({
      collection: 'resident-submissions',
      id: submission.id,
      data: { status: 'withdrawn' } as never,
      ...ctx.as('withdraw', reason ? { reason } : {}),
    })
  } catch (err) {
    return fail(messageOf(err))
  }
  refresh()
  redirect(`${submissionPath(localeOf(form), submission.reference ?? '')}?done=withdrawn`)
}
