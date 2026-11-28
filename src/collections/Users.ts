import { APIError, type CollectionConfig, type PayloadRequest } from 'payload'

import { superAdminFieldOnly, superAdminOnly, superAdminOrSelf } from '@/access'
import {
  accountStatuses,
  coverageLocations,
  DEFAULT_ROLE,
  hiddenUnlessSuperAdmin,
  isPastExpiry,
  isReporter,
  isStaff,
  isSuperAdmin,
  roles,
} from '@/access/roles'
import { ACTIONS, DEPARTMENT_SCOPE_MODULES, MODULES, SCOPES } from '@/access/permissions'
import { isInvitationCreate, randomSecret, sendInvitation } from '@/auth/invitations'
import { adminForgotPasswordEndpoint } from '@/auth/adminReset'
import { currentPasswordField, enforcePasswordPolicy } from '@/auth/passwordPolicy'
import { limitFailedLogins } from '@/auth/loginLimit'
import { limitPasswordResets, RESET_MIN_INTERVAL_MS } from '@/auth/resetLimit'
import { authCookieSettings } from '@/auth/residentCookie'
import { SESSION_SECONDS } from '@/auth/session'
import { lastLoginField, stampStatusChange, statusChangeFields } from '@/fields/accountFields'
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
    group: 'User Management',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'email',
    defaultColumns: ['name', 'email', 'role', 'accountStatus', 'accessExpiresAt'],
    description:
      'Super Admin, Panchayat Staff and News Reporters. When you add someone, type any temporary password — it is discarded. They receive an email invitation and choose their own password.',
    components: {
      // Super Admin: resend invitation, password-reset email, sign out everywhere (the "⋮" menu).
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
    read: superAdminOrSelf,
    // Only Super Admin creates accounts (§8.1). The very first account is created through
    // Payload's first-user screen, which the hook below makes the Super Admin.
    create: superAdminOnly,
    update: superAdminOrSelf,
    delete: superAdminOnly,
    // Unlocking an account locked after wrong passwords: Super Admin only (Payload's default
    // would allow any signed-in account).
    unlock: superAdminOnly,
  },
  hooks: {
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
      async ({ data, operation, originalDoc, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          // The very first account (Payload's first-user screen) becomes an active Super Admin.
          if (totalDocs === 0) return { ...data, role: 'super-admin', accountStatus: 'active' }
          // Accounts the Super Admin creates (admin screen or API) are invited: whatever password
          // was typed is replaced by an unknown random one, so nobody — the Super Admin included —
          // ever knows it. The person chooses their own from the invitation email. (Server
          // scripts without a signed-in user, e.g. the seed, keep what they set.)
          if (await isInvitationCreate(req)) {
            data.password = randomSecret()
            data.accountStatus = 'invited'
          }
          return data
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
    { name: 'name', type: 'text', required: true, maxLength: 120 },
    // Shown only on your own account; checked when you set a new password (auth/passwordPolicy.ts).
    currentPasswordField,
    // Phase 1 (K14): the sign-in email is changed by the Super Admin only (recorded in the Audit Log
    // as an account change). Merged into Payload's own email field, which keeps its other rules.
    { name: 'email', type: 'email', access: { update: superAdminFieldOnly } },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: DEFAULT_ROLE,
      options: [...roles],
      saveToJWT: true,
      // Users can never set or change their own role (§9, §10).
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: { position: 'sidebar' },
    },
    {
      name: 'accountStatus',
      type: 'select',
      required: true,
      defaultValue: 'invited',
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
      name: 'permissions',
      label: 'Module permissions',
      type: 'array',
      labels: { singular: 'Module', plural: 'Modules' },
      // The row heading shows the module and switches ("Events — View, Create").
      // Only the Super Admin sets permissions; the person can see their own.
      access: { create: superAdminFieldOnly, update: superAdminFieldOnly },
      admin: {
        condition: (data) => data?.role === 'staff',
        components: { RowLabel: '/components/admin/users/PermissionRowLabel#PermissionRowLabel' },
        description:
          'One row per module. Each switch is independent (Create does not include Edit, Edit does not include Publish). Changes apply at once.',
      },
      validate: (rows: unknown) => {
        const list = (Array.isArray(rows) ? rows : []) as { module?: string; scope?: string }[]
        const modules = list.map((r) => r?.module)
        if (new Set(modules).size !== modules.length) return 'Each module can be listed only once.'
        // "My department's records" exists only for Resident Services modules.
        const wrong = list.find((r) => r?.scope === 'department' && !DEPARTMENT_SCOPE_MODULES.includes(r.module as never))
        if (wrong) return "\"My department's records\" is only for Panchayat feedback, Project suggestions, Complaints, Development projects and Meetings."
        // Financial records have no assignee or department: Finance works on all records or none.
        if (list.some((r) => r?.module === 'finance' && r.scope !== 'all')) return 'Finance can only be given for "All records".'
        return true
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'module',
              type: 'select',
              required: true,
              options: MODULES.map(({ label, value }) => ({ label, value })),
              admin: { width: '50%' },
            },
            {
              name: 'scope',
              label: 'Records',
              type: 'select',
              required: true,
              defaultValue: 'all',
              options: [...SCOPES],
              admin: { width: '50%' },
            },
          ],
        },
        {
          type: 'row',
          fields: ACTIONS.map((action) => ({
            name: action,
            type: 'checkbox' as const,
            defaultValue: false,
            admin: { width: '20%' },
          })),
        },
      ],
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
        description: 'Area this reporter covers.',
        condition: (data) => data?.role === 'reporter',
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
        description: 'For future department administrators. Not used for residents.',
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
        condition: (data) => data?.role === 'reporter' || data?.role === 'staff',
        description: 'News articles written by this person. Deleted ones are in the News Trash.',
      },
    },
  ],
}
