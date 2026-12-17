import { APIError, type CollectionConfig, type PayloadRequest, type Where } from 'payload'
import { rebuildEffectivePermissions, summarisePermissions } from '@/lib/accounts/effectivePermissions'
import { deriveAccountRole, keepReporterRole, REPORTER_SUMMARY, theirRecordCollections } from '@/lib/accounts/accountRoles'
import { SELECTABLE_COLLECTIONS } from '@/access/permissions'

import { superAdminFieldOnly, superAdminOnly } from '@/access'
import {
  actsAsDelegateOn,
  hiddenUnlessSuperAdminOrDelegate,
  superAdminOrSelfField,
  usersSelfOrDelegate,
} from '@/access/accounts'
import {
  accountStatuses,
  coverageLocations,
  DEFAULT_ROLE,
  isPastExpiry,
  isReporter,
  isStaff,
  isSuperAdmin,
  roles,
} from '@/access/roles'
import { isInvitationCreate, randomSecret, sendInvitation } from '@/auth/invitations'
import { permissionsField } from '@/fields/permissionFields'
import { applyPresetRows } from '@/lib/accounts/presets'
import { adminForgotPasswordEndpoint } from '@/auth/adminReset'
import { currentPasswordField, enforcePasswordPolicy } from '@/auth/passwordPolicy'
import { limitFailedLogins } from '@/auth/loginLimit'
import { limitPasswordResets, RESET_MIN_INTERVAL_MS } from '@/auth/resetLimit'
import { authCookieSettings } from '@/auth/residentCookie'
import { SESSION_SECONDS } from '@/auth/session'
import { lastLoginField, stampStatusChange, statusChangeFields } from '@/fields/accountFields'
import { nameFields } from '@/fields/personFields'
import {
  auditAccountChange,
  auditAccountDelete,
  auditFailedAdminLogin,
  auditForgotPassword,
  auditLogin,
  auditLogout,
  notePasswordChange,
} from '@/hooks/auditTrail'

/** Active Super Admins other than `exceptId` (never leave the site without one). */
const otherActiveSuperAdmins = async (req: PayloadRequest, exceptId: number | string) =>
  (
    await req.payload.count({
      collection: 'users',
      where: {
        and: [
          { role: { equals: 'super-admin' } },
          { accountStatus: { equals: 'active' } },
          { id: { not_equals: exceptId } },
        ],
      },
      req,
    })
  ).totalDocs

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    group: 'Users & Access',
    // Super Admin; password delegates see the accounts assigned to them.
    hidden: hiddenUnlessSuperAdminOrDelegate,
    useAsTitle: 'email',
    defaultColumns: ['name', 'lastName', 'email', 'role', 'accountStatus', 'accessExpiresAt'],
    listSearchableFields: ['name', 'lastName', 'email'],
    description:
      'Super Admin, Panchayat Staff and News Reporters. When you add someone, the password you type is their password: share it with them directly (or tick “Email an invitation instead”). Saved passwords can never be shown, only replaced.',
    components: {
      // Super Admin: apply a preset, resend invitation, password-reset email, sign out everywhere.
      edit: { editMenuItems: ['/components/admin/users/AccountMenuItems#AccountMenuItems'] },
    },
  },
  // Saved list views (Panchayat Staff, News Reporters, Suspended…).
  enableQueryPresets: true,
  auth: {
    // Brute-force protection: lock the account for 15 minutes after 5 wrong passwords.
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    // A session lasts 7 days and is renewed while the person keeps using the admin (Payload's
    // own refresh), so it ends after 7 days of inactivity. Sessions are stored on the account,
    // so signing out, a password reset or a suspension ends them on the server.
    tokenExpiration: SESSION_SECONDS,
    useSessions: true,
    // Payload's own `payload-token` cookie (admin panel); Secure in production, SameSite=Lax.
    cookies: authCookieSettings,
    // At most one reset link per account every 20 minutes, on every path (auth/resetLimit.ts).
    forgotPassword: { minRequestInterval: RESET_MIN_INTERVAL_MS },
  },
  // The admin's "Forgot password" goes through the same limits as the website (auth/adminReset.ts).
  endpoints: [adminForgotPasswordEndpoint],
  access: {
    // Active Super Admins and active reporters. Reporters see only News, the Media Library and
    // their dashboard (everything else is hidden, and protected by access rules anyway).
    // Residents use the public site.
    admin: ({ req }) => isSuperAdmin(req.user) || isReporter(req.user) || isStaff(req.user),
    // Super Admin: everyone. Others: themselves, plus (password delegates) their assigned accounts,
    // where every field except the password is read-only for them (field access + the hook below).
    read: usersSelfOrDelegate,
    // Only Super Admin creates accounts (§8.1). The very first account is created through
    // Payload's first-user screen, which the hook below makes the Super Admin.
    create: superAdminOnly,
    update: usersSelfOrDelegate,
    delete: superAdminOnly,
    // Unlocking an account locked after wrong passwords: Super Admin only (Payload's default
    // would allow any signed-in account).
    unlock: superAdminOnly,
  },
  hooks: {
    // The account's role from the form: "Super Admin (full access)" and the Roles chosen.
    beforeValidate: [deriveAccountRole],
    // Too many failed sign-ins from one network address: refused for 15 minutes.
    beforeOperation: [limitFailedLogins, limitPasswordResets, enforcePasswordPolicy],
    beforeLogin: [
      ({ user }) => {
        // Active accounts sign in; an invited account signs in once, by setting its password from
        // the invitation link (it never knew the temporary one). Suspended, expired and
        // deactivated accounts cannot.
        const status = user?.accountStatus
        if ((status !== 'active' && status !== 'invited') || isPastExpiry(user)) {
          throw new APIError(
            'This account cannot sign in. Please contact the Super Admin.',
            403,
            undefined,
            true,
          )
        }
        return user
      },
    ],
    afterLogout: [auditLogout],
    afterForgotPassword: [auditForgotPassword],
    afterError: [auditFailedAdminLogin],
    afterDelete: [auditAccountDelete],
    afterLogin: [
      auditLogin,
      async ({ user, req }) => {
        // Record the sign-in; the first sign-in from the invitation makes the account Active.
        const activating = user?.accountStatus === 'invited'
        const lastLoginAt = new Date().toISOString()
        if (activating) {
          // A real status change: run the normal save (status history, audit).
          await req.payload.update({
            collection: 'users',
            id: user.id,
            data: { lastLoginAt, accountStatus: 'active' },
            overrideAccess: true,
            // Same database transaction as the sign-in (which holds this account's row).
            req,
            context: { invitationAccepted: true },
          })
        } else {
          // Only the timestamp: a direct write, without running every account hook.
          await req.payload.db.updateOne({ collection: 'users', id: user.id, data: { lastLoginAt }, req, returning: false })
        }
        if (activating) user.accountStatus = 'active'
        return user
      },
    ],
    beforeChange: [
      notePasswordChange,
      stampStatusChange,
      keepReporterRole,
      async ({ data, operation, originalDoc, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          // The very first account (Payload's first-user screen) becomes an active Super Admin.
          if (totalDocs === 0) return { ...data, role: 'super-admin', accountStatus: 'active' }
          // A preset chosen on the new account, with no rows typed by hand: copy its role and rows.
          const presetId = typeof data.permissionPreset === 'object' && data.permissionPreset ? data.permissionPreset.id : data.permissionPreset
          if (presetId && isSuperAdmin(req.user) && !(data.permissions as unknown[] | undefined)?.length) {
            const preset = await req.payload.findByID({ collection: 'permission-presets', id: presetId, depth: 0, req })
            data.role = preset.role
            data.permissions = preset.role === 'staff' ? applyPresetRows([], preset.permissions) : []
          }
          // "Email an invitation instead": the typed password is replaced by an unknown random one
          // and the person chooses their own from the email. Otherwise the typed password is the
          // password (shared with the person directly) and the account is active at once.
          if (await isInvitationCreate(req, data)) {
            data.password = randomSecret()
            data.accountStatus = 'invited'
          } else if (req.user && (!data.accountStatus || data.accountStatus === 'invited')) {
            data.accountStatus = 'active'
          }
          return data
        }
        // A password delegate may set a new password on an assigned account — nothing else.
        if (actsAsDelegateOn(req.user, originalDoc?.id)) {
          if (originalDoc?.role === 'super-admin' || !data.password) {
            throw new APIError('You can only set a new password for this account.', 403, undefined, true)
          }
          req.context.passwordSetBy = 'delegate'
          // Every other value goes back to what is stored; only the password changes, and every
          // session of that person ends.
          const kept = Object.fromEntries(
            Object.keys(data)
              .filter((key) => key !== 'password')
              .map((key) => [key, (originalDoc as Record<string, unknown>)[key]]),
          )
          return { ...kept, password: data.password, sessions: [] }
        }
        // A new password ends the other sessions: all of them when someone else sets it, every one
        // but the current sign-in when you change your own.
        if (data.password) {
          const own = req.user?.collection === 'users' && String(req.user.id) === String(originalDoc?.id)
          const currentSession = (req.user as { _sid?: string } | null)?._sid
          data.sessions = own
            ? ((originalDoc?.sessions ?? []) as { id?: string }[]).filter((s) => s.id === currentSession)
            : []
          req.context.passwordSetBy = own ? 'self' : isSuperAdmin(req.user) ? 'super-admin' : 'server'
        }
        // Leaving Active (suspended, expired, deactivated): end every session at once.
        if (
          originalDoc?.accountStatus === 'active' &&
          data.accountStatus &&
          data.accountStatus !== 'active'
        ) {
          data.sessions = []
        }
        // Never lock the site out of its own administration.
        const wasActiveAdmin =
          originalDoc?.role === 'super-admin' && originalDoc?.accountStatus === 'active'
        const stillActiveAdmin =
          (data.role ?? originalDoc?.role) === 'super-admin' &&
          (data.accountStatus ?? originalDoc?.accountStatus) === 'active'
        if (wasActiveAdmin && !stillActiveAdmin) {
          if (req.user && String(req.user.id) === String(originalDoc.id)) {
            throw new APIError(
              'You cannot remove your own Super Admin role or deactivate your own account. Ask another Super Admin.',
              400,
              undefined,
              true,
            )
          }
          if ((await otherActiveSuperAdmins(req, originalDoc.id)) === 0) {
            throw new APIError(
              'The last active Super Admin cannot be changed.',
              400,
              undefined,
              true,
            )
          }
        }
        return data
      },
    ],
    afterChange: [
      auditAccountChange,
      async ({ doc, operation, req, context }) => {
        // Invite new accounts (not the first Super Admin). A failed email never undoes the
        // account; the Super Admin can resend the invitation.
        if (operation === 'create' && doc.accountStatus === 'invited' && !context?.skipInvitation) {
          await sendInvitation(req.payload, doc, req).catch((err) =>
            req.payload.logger.error({ err }, 'Invitation email could not be sent'),
          )
        }
        return doc
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        if (req.user && String(req.user.id) === String(id)) {
          throw new APIError('You cannot delete your own account.', 400, undefined, true)
        }
        const target = await req.payload.findByID({ collection: 'users', id, depth: 0, req })
        if (
          target?.role === 'super-admin' &&
          target.accountStatus === 'active' &&
          (await otherActiveSuperAdmins(req, id)) === 0
        ) {
          throw new APIError('The last active Super Admin cannot be deleted.', 400, undefined, true)
        }
      },
    ],
  },
  fields: [
    // Name and Last Name (fields/personFields.ts): the person or the Super Admin (read-only for
    // password delegates). No mobile number on administrative accounts.
    nameFields({ first: 'Name', last: 'Last Name', access: { update: superAdminOrSelfField } }),
    {
      // Section A: on a new account the typed password is the password, shared directly with the
      // person. Tick this to email them a link to choose their own instead (the typed one is then
      // thrown away). Not stored.
      name: 'sendInvitation',
      label: 'Email an invitation instead',
      type: 'checkbox',
      virtual: true,
      defaultValue: false,
      // Readable by the Super Admin so Payload shows it on the create form (it is never stored).
      access: { create: superAdminFieldOnly, update: () => false, read: superAdminFieldOnly },
      admin: {
        // Payload makes virtual fields read-only unless this says otherwise.
        readOnly: false,
        condition: (data) => !data?.id,
        description: 'Leave unticked to share the password above with the person yourself (it works at once). Tick to email them a link to choose their own password.',
      },
    },
    // Shown only on your own account; checked when you set a new password (auth/passwordPolicy.ts).
    currentPasswordField,
    // Phase 1 (K14): the sign-in email is changed by the Super Admin only (recorded in the Audit Log
    // as an account change). Merged into Payload's own email field, which keeps its other rules.
    { name: 'email', type: 'email', access: { update: superAdminFieldOnly } },
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Account',
          fields: [
            {
              name: 'role',
              type: 'select',
              required: true,
              defaultValue: DEFAULT_ROLE,
              options: [...roles],
              saveToJWT: true,
              // Users can never set or change their own role (§9, §10).
              access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
              // Not chosen by hand any more: worked out on save from "Super Admin (full access)" and the
              // Roles chosen below (lib/accounts/accountRoles.ts). Kept, because every access rule reads it.
              admin: { hidden: true },
            },
            {
              // Super Admin: a tick box instead of a role. Not stored; shown from (and saved into) `role`.
              name: 'fullAccess',
              label: 'Super Admin (full access)',
              type: 'checkbox',
              virtual: true,
              // No default: "not sent" must differ from "unticked" (lib/accounts/accountRoles.ts).
              access: { read: superAdminOrSelfField, create: superAdminFieldOnly, update: superAdminFieldOnly },
              admin: {
                // Payload makes virtual fields read-only unless this says otherwise.
                readOnly: false,
                description: 'Can do everything, including accounts. Leave unticked and choose Roles below for everyone else.',
              },
              hooks: { afterRead: [({ siblingData }) => siblingData?.role === 'super-admin'] },
            },
            {
              // December 2026: this person's own JioAICloud folder (shared files), opened from the admin
              // navigation in a new tab. Only a link: nothing is fetched from or sent to JioAICloud.
              name: 'jioAiCloudLink',
              label: 'JioAICloud folder link',
              type: 'text',
              maxLength: 500,
              access: { read: superAdminOrSelfField, create: superAdminFieldOnly, update: superAdminOrSelfField },
              validate: (value: unknown) => {
                if (value === null || value === undefined || value === '') return true
                try {
                  return new URL(String(value)).protocol === 'https:' ? true : 'Paste the full link, starting with https://'
                } catch {
                  return 'Paste the full link, starting with https://'
                }
              },
              admin: {
                placeholder: 'https://www.jioaicloud.com/…',
                description: 'Optional: the JioAICloud folder this person works in. It appears as “My JioAICloud folder” in their admin menu and opens in a new tab.',
              },
            },
          ],
        },
        {
          label: 'Roles & permissions',
          fields: [
            {
              // Several sets at once (e.g. School Staff + Announcements). LINKED: editing a set in
              // "Permission presets" changes everyone who has it, at once (lib/accounts/effectivePermissions.ts).
              name: 'permissionSets',
              label: 'Roles',
              type: 'relationship',
              relationTo: 'permission-presets',
              hasMany: true,
              maxDepth: 0,
              filterOptions: { role: { in: ['staff', 'reporter'] } },
              // Our own check instead of Payload's: someone saving their own account cannot read the Roles
              // list, and only the Super Admin (or the server) chooses Roles anyway (field access).
              validate: async (value: unknown, { req }: { req: PayloadRequest }) => {
                if (req.user && !isSuperAdmin(req.user)) return true
                const chosen = [...new Set((Array.isArray(value) ? value : []).map((v) => String(typeof v === 'object' && v ? (v as { id: unknown }).id : v)))]
                if (!chosen.length) return true
                const found = await req.payload.count({
                  collection: 'permission-presets',
                  where: { and: [{ id: { in: chosen } }, { role: { in: ['staff', 'reporter'] } }] },
                  overrideAccess: true,
                  req,
                })
                return found.totalDocs === chosen.length ? true : 'Choose Roles from User Management → Roles.'
              },
              access: { read: superAdminOrSelfField, create: superAdminFieldOnly, update: superAdminFieldOnly },
              admin: {
                condition: (data) => !data?.fullAccess,
                description:
                  'Choose one or more Roles (made under User Management → Roles). Linked: when you change a Role, everyone who has it gets the change at once. "News Reporter" is built in and is used on its own.',
              },
            },
            {
              // "Selected records" (spec §2B): WHICH records this person works on. Roles say what someone may
              // do; this list says where, for every Role or extra row set to "Selected records".
              name: 'workRecords',
              label: 'Their records',
              type: 'relationship',
              relationTo: SELECTABLE_COLLECTIONS,
              hasMany: true,
              // Ids only when the account is loaded (they are checked on every request).
              maxDepth: 0,
              access: { read: superAdminOrSelfField, create: superAdminFieldOnly, update: superAdminFieldOnly },
              // Offer only the kinds of records this person's Roles / extra rows use with "Their records".
              filterOptions: async ({ relationTo, data, req }) => (await theirRecordCollections(req, data)).has(relationTo),
              // Saving is not limited by that list: records kept from an earlier Role do no harm (they only
              // count for modules set to "Their records").
              validate: () => true,
              admin: {
                condition: (data) => !data?.fullAccess,
                description:
                  'The school, hospital, place, project… this person looks after. Only the kinds of records their Roles use with "Their records" are offered (choose the Roles first, then save once if the list is empty). Records assigned to them are always included.',
              },
            },
            permissionsField({
              withSelected: true,
              condition: (data) => !data?.fullAccess,
              label: 'Extra permissions (this person only)',
              description:
                'Optional: single permissions for this person, on top of their Roles. One row per module; each switch is independent (Create does not include Edit, Edit does not include Publish). "Their records" means the records picked under "Their records" above. Changes apply at once.',
            }),
            {
              // Sets + extra rows, as every permission check reads them. Never taken from input: rebuilt on
              // every save, and when one of the person's sets changes.
              name: 'effectivePermissions',
              type: 'json',
              access: { read: superAdminOrSelfField, create: () => false, update: () => false },
              admin: { hidden: true },
              hooks: { beforeChange: [rebuildEffectivePermissions] },
            },
            {
              name: 'permissionSummary',
              label: 'Final permissions (Roles + extra)',
              type: 'textarea',
              virtual: true,
              access: { read: superAdminOrSelfField, create: () => false, update: () => false },
              admin: {
                readOnly: true,
                condition: (data) => !data?.fullAccess,
                description: 'What this person can do in total, worked out from their Roles and extra permissions when last saved.',
              },
              hooks: {
                afterRead: [
                  ({ siblingData }) =>
                    siblingData?.role === 'reporter'
                      ? REPORTER_SUMMARY
                      : summarisePermissions(Array.isArray(siblingData?.effectivePermissions) ? siblingData.effectivePermissions : siblingData?.permissions),
                ],
              },
            },
          ],
        },
        {
          label: 'Password help',
          fields: [
            {
              // Additional permission (spec §2B, §7): set new passwords for the accounts listed below only.
              name: 'canResetPasswords',
              label: "Can reset assigned users' passwords",
              type: 'checkbox',
              defaultValue: false,
              access: { read: superAdminOrSelfField, create: superAdminFieldOnly, update: superAdminFieldOnly },
              admin: {
                condition: (data) => !data?.fullAccess,
                description: 'They can set a new password for the accounts chosen below — never for a Super Admin or a resident. Every reset signs that person out everywhere and is recorded.',
              },
            },
            {
              name: 'passwordResetTargets',
              label: 'Accounts they can reset',
              type: 'relationship',
              relationTo: 'users',
              hasMany: true,
              maxDepth: 0,
              access: { read: superAdminOrSelfField, create: superAdminFieldOnly, update: superAdminFieldOnly },
              filterOptions: ({ id }): Where => {
                const notAdmin: Where = { role: { not_equals: 'super-admin' } }
                return id ? { and: [notAdmin, { id: { not_equals: id } }] } : notAdmin
              },
              validate: async (value: unknown, { req, id }: { req: PayloadRequest; id?: number | string }) => {
                const ids = (Array.isArray(value) ? value : []).map((v) => (typeof v === 'object' && v ? (v as { id: number }).id : v))
                if (!ids.length) return true
                if (id !== undefined && ids.some((v) => String(v) === String(id))) return 'Their own account cannot be in this list.'
                const admins = await req.payload.count({
                  collection: 'users',
                  where: { and: [{ id: { in: ids } }, { role: { equals: 'super-admin' } }] },
                  overrideAccess: true,
                  req,
                })
                return admins.totalDocs ? 'Super Admin accounts cannot be reset by others.' : true
              },
              admin: { condition: (data) => Boolean(data?.canResetPasswords) },
            },
          ],
        },
        {
          label: 'Activity & articles',
          fields: [
            {
              // Everything this person did (Audit Log entries where they are the actor), newest first.
              name: 'activity',
              label: 'Account activity',
              type: 'join',
              collection: 'audit-log',
              on: 'actor',
              defaultSort: '-createdAt',
              defaultLimit: 10,
              access: { read: ({ req }) => isSuperAdmin(req.user) },
              admin: {
                allowCreate: false,
                defaultColumns: ['createdAt', 'action', 'recordTitle', 'result'],
                condition: (_data, _sibling, { user }) => isSuperAdmin(user as never),
                description: 'What this person did (from the Audit Log).',
              },
            },
            {
              // The News articles this person wrote, newest first (Payload's join table). Each row opens
              // the article; what is listed still follows the News rules for whoever is looking.
              name: 'articles',
              label: 'Articles',
              type: 'join',
              collection: 'news',
              on: 'author',
              defaultSort: '-updatedAt',
              defaultLimit: 10,
              admin: {
                allowCreate: false,
                defaultColumns: ['title', 'status', 'coverageLocation', 'publishedAt', 'updatedAt'],
                condition: (data) => !data?.fullAccess,
                description: 'News articles written by this person. Deleted ones are in the News Trash.',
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
      defaultValue: 'active',
      options: [...accountStatuses],
      index: true,
      // Users can never change their own status (§9, §10).
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: {
        position: 'sidebar',
        description:
          'Only Active accounts can do anything. Suspending ends the person’s sessions at once; their articles and history are kept.',
      },
    },
    {
      // Section B: a ready-made starting point. On a new account, choosing a preset (and adding no
      // rows by hand) copies its role and rows when you save. On an existing account use
      // ⋮ → “Apply permission preset”, which shows the change before saving it.
      name: 'permissionPreset',
      label: 'Permission preset',
      type: 'relationship',
      relationTo: 'permission-presets',
      maxDepth: 0,
      access: { read: superAdminFieldOnly, create: superAdminFieldOnly, update: () => false },
      // Replaced by "Permission sets" below (linked, several at once). Kept for accounts made
      // before; not shown.
      admin: { hidden: true },
    },
    statusChangeFields,
    lastLoginField,
    {
      name: 'accessExpiresAt',
      label: 'Access expires',
      type: 'date',
      index: true,
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Optional, for temporary staff. Access stops automatically at this time.',
      },
    },
    {
      name: 'invitationSentAt',
      type: 'date',
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true, condition: (data) => data?.accountStatus === 'invited' },
    },
    {
      name: 'coverageLocation',
      type: 'select',
      options: [...coverageLocations],
      // Set by the Super Admin only; a reporter cannot widen their own coverage.
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: {
        position: 'sidebar',
        description: 'Only for the News Reporter Role: the area this reporter covers.',
        condition: (data) => !data?.fullAccess,
      },
      validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
        siblingData?.role === 'reporter' && !value ? 'Choose the area this reporter covers.' : true,
    },
    {
      name: 'department',
      type: 'relationship',
      relationTo: 'departments',
      admin: {
        position: 'sidebar',
        description: "Their department. Used by the “My department's records” option in Module permissions.",
      },
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
    },
    {
      name: 'facility',
      type: 'relationship',
      relationTo: 'facilities',
      admin: {
        position: 'sidebar',
        description: 'For future facility administrators (a specific school, hospital, temple).',
      },
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
    },
  ],
}
