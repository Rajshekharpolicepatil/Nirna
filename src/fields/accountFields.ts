import type { CollectionBeforeChangeHook, Field, FieldAccess } from 'payload'

import { isSuperAdmin } from '@/access/roles'

const serverOnly: FieldAccess = () => false
const superAdminOnly: FieldAccess = ({ req }) => isSuperAdmin(req.user)

/**
 * Status history shown on every account (staff, reporters, residents): why it was last changed
 * (Super Admin types the reason), when, and by whom (filled in by the server). The full trail of
 * every change goes to the Audit Log.
 */
export const statusChangeFields: Field = {
  name: 'statusChange',
  label: 'Last status change',
  type: 'group',
  admin: { position: 'sidebar' },
  access: { read: superAdminOnly },
  fields: [
    {
      name: 'reason',
      type: 'textarea',
      maxLength: 500,
      access: { create: superAdminOnly, update: superAdminOnly },
      admin: { description: 'Why the account was suspended, deactivated or reactivated (internal).' },
    },
    { name: 'changedAt', type: 'date', access: { create: serverOnly, update: serverOnly }, admin: { readOnly: true } },
    {
      name: 'changedBy',
      type: 'relationship',
      relationTo: 'users',
      access: { create: serverOnly, update: serverOnly },
      admin: { readOnly: true },
    },
  ],
}

/** Last successful sign-in (one write per sign-in; used for "last activity" filters). */
export const lastLoginField: Field = {
  name: 'lastLoginAt',
  label: 'Last sign-in',
  type: 'date',
  index: true,
  access: { create: serverOnly, update: serverOnly },
  admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
}

/** Stamp when, and by whom, the account status changed. */
export const stampStatusChange: CollectionBeforeChangeHook = ({ data, originalDoc, operation, req }) => {
  if (operation === 'update' && data.accountStatus && data.accountStatus !== originalDoc?.accountStatus) {
    data.statusChange = {
      ...(originalDoc?.statusChange ?? {}),
      ...(data.statusChange ?? {}),
      changedAt: new Date().toISOString(),
      changedBy: isSuperAdmin(req.user) ? req.user!.id : null,
    }
  }
  return data
}
