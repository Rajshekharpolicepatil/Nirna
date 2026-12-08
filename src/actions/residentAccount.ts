'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { cancelAccountDeletion, requestAccountDeletion } from '@/auth/accountAdmin'
import { startEmailChange } from '@/auth/emailChange'
import { getPayloadClient, getSignedInResident } from '@/auth/residentSession'
import { RESIDENT_NOTIFICATION_TOPICS } from '@/collections/Residents'
import { deletionRequestNotice, notifyOffice } from '@/email/officeNotices'
import {
  type AccountFormState,
  type AccountMessage,
  checkEmail,
  checkLastName,
  checkName,
  checkRequiredMobile,
  checkWard,
  type FieldErrors,
  hasErrors,
  newPasswordErrors,
  normaliseMobile,
  tidyText,
} from '@/utilities/accountForms'

/**
 * The signed-in resident's own account actions (Resident Dashboard). Each one finds the resident
 * from the session on the server — never from an ID sent by the browser — and then acts WITH
 * access control as that resident.
 */

const fail = (message: AccountMessage, fields?: FieldErrors): AccountFormState => ({
  status: 'error',
  message,
  ...(fields && { fields }),
})
/** Same rules as the registration form (utilities/accountForms.ts), field by field. */
const invalid = (fields: FieldErrors) => fail('invalid', fields)
const str = (form: FormData, name: string) => {
  const v = form.get(name)
  return typeof v === 'string' ? v : ''
}
const refresh = () => revalidatePath('/[locale]/resident', 'layout')

async function context() {
  const resident = await getSignedInResident()
  if (!resident) return null
  return { payload: await getPayloadClient(), resident, as: { overrideAccess: false as const, user: { ...resident, collection: 'residents' } as never } }
}

/**
 * Checks the resident's current password. It is a real sign-in attempt, so wrong guesses count
 * towards the 15-minute lockout. Returns the message to show, or null when it is right.
 */
async function currentPasswordProblem(
  ctx: NonNullable<Awaited<ReturnType<typeof context>>>,
  current: string,
): Promise<AccountMessage | null> {
  try {
    await ctx.payload.login({ collection: 'residents', data: { email: ctx.resident.email, password: current } })
    return null
  } catch (err) {
    return (err as { name?: string })?.name === 'LockedAuth' ? 'locked' : 'wrongPassword'
  }
}

export async function updateProfile(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const errors: FieldErrors = {}
  const nameProblem = checkName(str(form, 'name'))
  if (nameProblem) errors.name = nameProblem
  const lastNameProblem = checkLastName(str(form, 'lastName'))
  if (lastNameProblem) errors.lastName = lastNameProblem
  const mobileProblem = checkRequiredMobile(str(form, 'mobile'))
  if (mobileProblem) errors.mobile = mobileProblem
  const wardProblem = checkWard(str(form, 'ward'))
  if (wardProblem) errors.ward = wardProblem
  if (hasErrors(errors)) return invalid(errors)
  const name = tidyText(str(form, 'name'))
  const lastName = tidyText(str(form, 'lastName'))
  const mobile = normaliseMobile(str(form, 'mobile'))
  const ward = tidyText(str(form, 'ward'))
  const language = form.get('preferredLanguage')
  try {
    await ctx.payload.update({
      collection: 'residents',
      id: ctx.resident.id,
      data: { name, lastName, mobile, ward: ward || null, preferredLanguage: language === 'en' ? 'en' : 'kn' },
      ...ctx.as,
    })
    refresh()
    return { status: 'ok', message: 'saved' }
  } catch {
    return fail('error')
  }
}

export async function changePassword(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const current = str(form, 'currentPassword')
  const errors: FieldErrors = newPasswordErrors(form, { email: ctx.resident.email, name: ctx.resident.name })
  if (!current) errors.currentPassword = 'required'
  if (hasErrors(errors)) return invalid(errors)
  const wrong = await currentPasswordProblem(ctx, current)
  if (wrong) return fail(wrong)
  try {
    // Payload keeps this session and ends every other one.
    await ctx.payload.update({
      collection: 'residents',
      id: ctx.resident.id,
      data: { password: form.get('password') as string },
      ...ctx.as,
      context: { accountFormVerified: true },
    })
    return { status: 'ok', message: 'passwordChanged' }
  } catch {
    return fail('error')
  }
}

export async function requestEmailChange(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const problem = checkEmail(str(form, 'email'))
  const current = str(form, 'currentPassword')
  const errors: FieldErrors = {}
  if (problem) errors.email = problem
  if (!current) errors.currentPassword = 'required'
  if (hasErrors(errors)) return invalid(errors)
  const email = tidyText(str(form, 'email')).toLowerCase()
  // Phase 1 (K6): someone using a signed-in device must also know the password to move the account.
  const wrong = await currentPasswordProblem(ctx, current)
  if (wrong) return fail(wrong)
  try {
    const result = await startEmailChange(ctx.payload, ctx.resident, email)
    if (result === 'same') return invalid({ email: 'emailInvalid' })
    refresh()
    return { status: 'ok', message: 'emailSent', detail: email }
  } catch {
    return fail('error')
  }
}

export async function saveNotificationPreferences(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  const prefs = Object.fromEntries(RESIDENT_NOTIFICATION_TOPICS.map((t) => [t, form.get(t) === 'on']))
  try {
    await ctx.payload.update({
      collection: 'residents',
      id: ctx.resident.id,
      data: { notificationPreferences: prefs, emailUpdates: form.get('emailUpdates') === 'on' },
      ...ctx.as,
    })
    refresh()
    return { status: 'ok', message: 'saved' }
  } catch {
    return fail('error')
  }
}

export async function requestDeletion(_prev: AccountFormState, form: FormData): Promise<AccountFormState> {
  const ctx = await context()
  if (!ctx) return fail('blocked')
  if (ctx.resident.accountStatus !== 'active') return fail('invalid')
  const reason = tidyText(str(form, 'reason'))
  if (reason.length > 1000) return fail('invalid')
  try {
    await requestAccountDeletion(ctx.payload, ctx.resident.id, reason || undefined)
    refresh()
    after(() => notifyOffice(ctx.payload, deletionRequestNotice(ctx.resident.id)))
    return { status: 'ok' }
  } catch {
    return fail('error')
  }
}

export async function cancelDeletion(): Promise<void> {
  const ctx = await context()
  if (!ctx || ctx.resident.accountStatus !== 'deletion-requested') return
  await cancelAccountDeletion(ctx.payload, ctx.resident.id)
  refresh()
}

/** Mark all of the resident's OWN unread notifications as read. */
export async function markAllNotificationsRead(): Promise<void> {
  const ctx = await context()
  if (!ctx) return
  await ctx.payload
    .update({
      collection: 'notifications',
      where: { and: [{ recipientResident: { equals: ctx.resident.id } }, { readAt: { exists: false } }] },
      data: { readAt: new Date().toISOString() },
      ...ctx.as,
    })
    .catch(() => undefined)
  refresh()
}

/** Mark one of the resident's OWN notifications as read (others' are invisible to them). */
export async function markNotificationRead(form: FormData): Promise<void> {
  const ctx = await context()
  const id = Number(form.get('id'))
  if (!ctx || !Number.isInteger(id) || id <= 0) return
  await ctx.payload
    .update({ collection: 'notifications', id, data: { readAt: new Date().toISOString() }, ...ctx.as })
    .catch(() => undefined)
  refresh()
}
