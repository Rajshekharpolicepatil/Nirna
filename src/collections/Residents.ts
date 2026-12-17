import { APIError, type Access, type CollectionConfig, type FieldAccess } from 'payload'

import { superAdminFieldOnly, superAdminOnly } from '@/access'
import { hiddenUnlessSuperAdmin, isSuperAdmin } from '@/access/roles'
import { limitFailedLogins } from '@/auth/loginLimit'
import { enforcePasswordPolicy } from '@/auth/passwordPolicy'
import { limitPasswordResets, RESET_MIN_INTERVAL_MS } from '@/auth/resetLimit'
import { authCookieSettings, RESIDENT_SIGNED_IN_STATUSES, residentAuthEndpoints } from '@/auth/residentCookie'
import { SESSION_SECONDS } from '@/auth/session'
import { fill, renderEmail } from '@/email/layout'
import { lastLoginField, stampStatusChange, statusChangeFields } from '@/fields/accountFields'
import { isMissingRequired, nameFields, shown } from '@/fields/personFields'
import {
  auditFailedAdminLogin,
  auditForgotPassword,
  auditLogin,
  auditLogout,
  auditResidentChange,
  notePasswordChange,
} from '@/hooks/auditTrail'
import { getAccountTexts, getSiteName, siteUrl } from '@/email/texts'
import { applyDeletionDecision, finishDeletionApproval } from '@/hooks/residentDeletion'
import { isLocale, type Locale } from '@/i18n/config'
import { startsLikeFormula } from '@/utilities/accountForms'

import { notificationCategories } from './notificationCategories'

/** Topics a resident can switch on or off (emergency is not in the list: always on). */
export const RESIDENT_NOTIFICATION_TOPICS = [
  'complaint',
  'feedback',
  'project',
  'meeting',
  'event',
  'scheme',
  'announcement',
] as const

/** Password-reset links for residents stay valid this long. */
export const RESET_MINUTES = 60

export const residentStatuses = [
  { label: 'Pending verification', value: 'pending-verification' },
  { label: 'Active', value: 'active' },
  { label: 'Suspended', value: 'suspended' },
  { label: 'Deletion requested', value: 'deletion-requested' },
  { label: 'Deleted', value: 'deleted' },
] as const

type MaybeResident = { collection?: string | null; id?: number | string } | null | undefined

/** A signed-in resident (never a staff account, even with the same ID number). */
export const isResident = (user: unknown): boolean =>
  (user as MaybeResident)?.collection === 'residents'

/**
 * A resident whose account may be used right now (active, or waiting for a deletion decision).
 * Payload reloads the account on every request, so suspending one takes effect at once — through
 * the API as well as on the website (Phase 1, K8).
 */
export const isSignedInResident = (user: unknown): boolean =>
  isResident(user) && RESIDENT_SIGNED_IN_STATUSES.has(String((user as { accountStatus?: unknown }).accountStatus ?? ''))

/** Super Admin: every resident. A resident: only their own account. Everyone else: nothing. */
const superAdminOrSelfResident: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  if (isSignedInResident(req.user)) return { id: { equals: req.user!.id } }
  return false
}

const selfOrSuperAdminField: FieldAccess = ({ req }) => isSuperAdmin(req.user) || isSignedInResident(req.user)

/** The deletion decision can be made by the Super Admin only, and only while the request is open. */
const whileDeletionIsOpen: FieldAccess = ({ req, doc }) =>
  isSuperAdmin(req.user) && (doc as { accountStatus?: string } | undefined)?.accountStatus === 'deletion-requested'

const languageOf = (user: { preferredLanguage?: string | null } | undefined): Locale =>
  isLocale(user?.preferredLanguage) ? user!.preferredLanguage : 'kn'

/**
 * Residents (requirements §7): a SEPARATE sign-in from the admin Users. They register on the
 * public website, verify their email, and use the Resident Dashboard. They can never open the
 * Payload admin panel. Built on Payload's own authentication: hashed passwords, email
 * verification, password reset, failed-login lockout and server-side sessions.
 */
export const Residents: CollectionConfig = {
  slug: 'residents',
  labels: { singular: 'Resident account', plural: 'Resident accounts' },
  admin: {
    group: 'Users & Access',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'email',
    defaultColumns: ['name', 'lastName', 'email', 'ward', 'accountStatus', 'createdAt'],
    listSearchableFields: ['name', 'lastName', 'email', 'mobile'],
    description: 'Villagers registered on the public website. They cannot open this admin panel.',
    components: {
      // Super Admin: resend verification, password-reset email, sign out everywhere (the "⋮" menu).
      edit: { editMenuItems: ['/components/admin/users/AccountMenuItems#AccountMenuItems'] },
    },
  },
  // Saved list views (Panchayat Staff, News Reporters, Suspended…).
  enableQueryPresets: true,
  // Residents' sign-in uses its OWN cookie, so it never touches an admin session in the same browser.
  endpoints: residentAuthEndpoints,
  auth: {
    cookies: authCookieSettings,
    tokenExpiration: SESSION_SECONDS,
    useSessions: true,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    verify: {
      generateEmailSubject: async ({ req, user }) => {
        const t = await getAccountTexts(req.payload, languageOf(user), req)
        return t.emailVerify?.subject || 'Confirm your email address'
      },
      generateEmailHTML: async ({ req, token, user }) => {
        const lang = languageOf(user)
        const [t, siteName] = await Promise.all([
          getAccountTexts(req.payload, lang, req),
          getSiteName(req.payload, lang, req),
        ])
        const e = t.emailVerify ?? {}
        return renderEmail({
          lang,
          siteName,
          heading: e.heading || 'Confirm your email address',
          body: fill(e.body || 'Hello {name},\n\nPlease confirm your email address to finish registering.', {
            name: user?.name ?? '',
          }),
          buttonLabel: e.button || 'Confirm email',
          url: `${siteUrl()}/${lang}/verify-email?token=${encodeURIComponent(token)}`,
          note: e.note || undefined,
        })
      },
    },
    forgotPassword: {
      expiration: RESET_MINUTES * 60 * 1000,
      // At most one reset link per account every 20 minutes, on every path (auth/resetLimit.ts).
      minRequestInterval: RESET_MIN_INTERVAL_MS,
      generateEmailSubject: async ({ req, user } = {}) => {
        const t = await getAccountTexts(req!.payload!, languageOf(user as never), req)
        return t.emailReset?.subject || 'Reset your password'
      },
      generateEmailHTML: async ({ req, token, user } = {}) => {
        const lang = languageOf(user as never)
        const [t, siteName] = await Promise.all([
          getAccountTexts(req!.payload!, lang, req),
          getSiteName(req!.payload!, lang, req),
        ])
        const e = t.emailReset ?? {}
        return renderEmail({
          lang,
          siteName,
          heading: e.heading || 'Reset your password',
          body: fill(e.body || 'Hello {name},\n\nUse the button below to choose a new password.', {
            name: (user as { name?: string } | undefined)?.name ?? '',
          }),
          buttonLabel: e.button || 'Choose a new password',
          url: `${siteUrl()}/${lang}/reset-password?token=${encodeURIComponent(token ?? '')}`,
          note: fill(e.note || 'This link works once and expires in {minutes} minutes.', {
            minutes: RESET_MINUTES,
          }),
        })
      },
    },
  },
  access: {
    // Never the admin panel.
    admin: () => false,
    // Registration goes through the website's form (with its own checks), never the open API.
    create: superAdminOnly,
    read: superAdminOrSelfResident,
    update: superAdminOrSelfResident,
    delete: superAdminOnly,
    unlock: superAdminOnly,
  },
  hooks: {
    // Too many failed sign-ins from one network address: refused for 15 minutes.
    beforeOperation: [limitFailedLogins, limitPasswordResets, enforcePasswordPolicy],
    beforeLogin: [
      ({ user }) => {
        // Suspended or deleted residents can still browse the public site, but not sign in.
        if (user?.accountStatus === 'suspended' || user?.accountStatus === 'deleted') {
          throw new APIError('This account cannot sign in.', 403, undefined, true)
        }
        return user
      },
    ],
    // The audit entry first, then the clean-up after an approved deletion (it covers that entry).
    afterChange: [auditResidentChange, finishDeletionApproval],
    afterLogout: [auditLogout],
    afterForgotPassword: [auditForgotPassword],
    afterError: [auditFailedAdminLogin],
    afterLogin: [
      auditLogin,
      async ({ user, req }) => {
        // Record the sign-in; a verified account still marked "pending" becomes Active.
        const activating = user?.accountStatus === 'pending-verification' && user._verified
        const lastLoginAt = new Date().toISOString()
        if (activating) {
          await req.payload.update({
            collection: 'residents',
            id: user.id,
            data: { lastLoginAt, accountStatus: 'active' },
            overrideAccess: true,
            // Same database transaction as the sign-in (which holds this account's row).
            req,
          })
        } else {
          // Only the timestamp: a direct write, without running every account hook.
          await req.payload.db.updateOne({ collection: 'residents', id: user.id, data: { lastLoginAt }, req, returning: false })
        }
        if (activating) user.accountStatus = 'active'
        return user
      },
    ],
    beforeChange: [
      // First: a deletion decision may change the status (stamped and ending sessions below).
      applyDeletionDecision,
      notePasswordChange,
      stampStatusChange,
      ({ data, originalDoc, operation, req, context }) => {
        // Suspended or deleted: end every session at once. (A pending deletion request keeps the
        // resident signed in, so they can follow it.)
        if (
          operation === 'update' &&
          (data.accountStatus === 'suspended' || data.accountStatus === 'deleted') &&
          originalDoc?.accountStatus !== data.accountStatus
        ) {
          data.sessions = []
        }
        // A resident changes their email or password only through the website's own forms
        // (new email verified first; current password required) — never with a direct API call,
        // e.g. from a stolen session.
        if (operation === 'update' && isResident(req.user) && !context?.accountFormVerified) {
          if (data.email && data.email !== originalDoc?.email) {
            throw new APIError('Change your email address from your profile page.', 403, undefined, true)
          }
          if (data.password) {
            throw new APIError('Change your password from your profile page.', 403, undefined, true)
          }
        }
        return data
      },
    ],
  },
  fields: [
    // First name (the existing `name` column, which held the full name) and Last name. Phase 1 (K5):
    // no spreadsheet formulas, also through the API and the admin (fields/personFields.ts).
    nameFields({ first: 'First name', last: 'Last name' }),
    {
      // A new email address waiting for confirmation (the token itself is stored only as a hash).
      name: 'emailChange',
      type: 'group',
      access: { read: superAdminFieldOnly, create: () => false, update: () => false },
      admin: { hidden: true },
      fields: [
        { name: 'newEmail', type: 'email' },
        // Never readable through the API, not even by the Super Admin (the server reads it directly).
        { name: 'tokenHash', type: 'text', index: true, access: { read: () => false } },
        { name: 'expiresAt', type: 'date' },
      ],
    },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Profile',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  // Required at sign-up (the website checks it). Residents who registered before it was
                  // required keep an empty number until they add one; once given it cannot be removed.
                  name: 'mobile',
                  label: 'Mobile number',
                  type: 'text',
                  required: true,
                  maxLength: 20,
                  admin: { width: '50%', condition: shown },
                  validate: ((value: unknown, ctx: Parameters<typeof isMissingRequired>[1]) =>
                    isMissingRequired(value, ctx)
                      ? 'This field is required.'
                      : !value || (typeof value === 'string' && /^\+?[0-9 ]{10,15}$/.test(value.trim()))
                        ? true
                        : 'Enter a valid mobile number.') as never,
                },
                {
                  name: 'ward',
                  type: 'text',
                  maxLength: 60,
                  admin: { width: '50%' },
                  validate: (value: unknown) =>
                    typeof value === 'string' && startsLikeFormula(value) ? 'The ward cannot start with = + - or @.' : true,
                },
              ],
            },
          ],
        },
        {
          label: 'Notifications & language',
          fields: [
            {
              name: 'preferredLanguage',
              label: 'Language for emails and notifications',
              type: 'select',
              required: true,
              defaultValue: 'kn',
              options: [
                { label: 'ಕನ್ನಡ (Kannada)', value: 'kn' },
                { label: 'English', value: 'en' },
              ],
              access: { update: selfOrSuperAdminField },
            },
            {
              name: 'notificationPreferences',
              label: 'Notifications wanted',
              type: 'group',
              access: { update: selfOrSuperAdminField },
              admin: { description: 'Emergency alerts are always shown and cannot be switched off.' },
              fields: RESIDENT_NOTIFICATION_TOPICS.map((value) => ({
                name: value,
                type: 'checkbox' as const,
                defaultValue: true,
                label: notificationCategories.find((c) => c.value === value)?.label ?? value,
              })),
            },
            {
              // Phase 2 (D11): short emails about the resident's OWN submissions (information requested,
              // reply added, resolved). Website notices are sent either way.
              name: 'emailUpdates',
              label: 'Email me about my submissions',
              type: 'checkbox',
              defaultValue: true,
              access: { update: selfOrSuperAdminField },
            },
          ],
        },
        {
          label: 'Account & activity',
          fields: [
            {
              // The resident's request (filled in by the website) and the Super Admin's decision, made
              // here: choose Approve or Reject, give a reason and Save (hooks/residentDeletion.ts).
              name: 'deletionRequest',
              label: 'Account deletion request',
              type: 'group',
              access: { read: selfOrSuperAdminField, create: () => false, update: superAdminFieldOnly },
              admin: {
                condition: (data) => Boolean(data?.deletionRequest?.requestedAt),
                description:
                  'To decide: choose Approve or Reject, give a reason and save. Approving erases the name, email, mobile and ward permanently and keeps the record anonymously; it cannot be undone. Rejecting makes the account active again.',
              },
              fields: [
                { name: 'requestedAt', type: 'date', access: { update: () => false }, admin: { readOnly: true } },
                { name: 'reason', label: 'Resident’s reason', type: 'textarea', maxLength: 1000, access: { update: () => false }, admin: { readOnly: true } },
                {
                  name: 'decision',
                  type: 'select',
                  access: { update: whileDeletionIsOpen },
                  options: [
                    { label: 'Waiting for review', value: 'pending' },
                    { label: 'Approved — account deleted', value: 'approved' },
                    { label: 'Rejected', value: 'rejected' },
                  ],
                },
                {
                  name: 'decisionReason',
                  label: 'Reason for the decision',
                  type: 'textarea',
                  maxLength: 1000,
                  access: { update: whileDeletionIsOpen },
                  validate: (value: unknown, { siblingData }: { siblingData?: { decision?: string | null } }) =>
                    (siblingData?.decision === 'approved' || siblingData?.decision === 'rejected') &&
                    !(typeof value === 'string' && value.trim())
                      ? 'Give a reason for your decision.'
                      : true,
                },
                { name: 'decidedAt', type: 'date', access: { update: () => false }, admin: { readOnly: true } },
                { name: 'decidedBy', type: 'relationship', relationTo: 'users', access: { update: () => false }, admin: { readOnly: true } },
              ],
            },
            {
              // Everything this person did (Audit Log entries where they are the actor), newest first.
              name: 'activity',
              label: 'Account activity',
              type: 'join',
              collection: 'audit-log',
              on: 'actorResident',
              defaultSort: '-createdAt',
              defaultLimit: 10,
              access: { read: ({ req }) => isSuperAdmin(req.user) },
              admin: {
                defaultColumns: ['createdAt', 'action', 'recordTitle', 'result'],
                condition: (_data, _sibling, { user }) => isSuperAdmin(user as never),
                description: 'What this resident did (from the Audit Log).',
              },
            },
          ],
        },
      ],
    },
    {
      name: 'accountStatus',
      type: 'select',
      required: true,
      defaultValue: 'pending-verification',
      index: true,
      options: [...residentStatuses],
      // Set by the server (verification) and the Super Admin only — never by the resident.
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: { position: 'sidebar' },
    },
    statusChangeFields,
    lastLoginField,
    {
      name: 'registrationKey',
      type: 'text',
      index: true,
      // One-way hash of the network address used to register (registration rate limit only).
      access: { read: () => false, create: () => false, update: () => false },
      admin: { hidden: true },
    },
  ],
}
