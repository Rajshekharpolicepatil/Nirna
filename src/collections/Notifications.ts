import type { Access, CollectionConfig, FieldAccess, Where } from 'payload'

import { isActive, isSuperAdmin } from '@/access/roles'

import { notificationCategories } from './notificationCategories'
import { isResident, isSignedInResident } from './Residents'

/**
 * Website notifications — ONE collection for everybody (requirements §4.5, §8.7): Super Admin and
 * staff see theirs in the admin, residents on their dashboard. Written only by the server (for
 * example the daily account check); the recipient can only mark one as read.
 */
export { notificationCategories }

/** Your own notifications only (staff accounts and residents are told apart by collection). */
const ownNotifications: Access = ({ req }) => {
  if (isResident(req.user)) return isSignedInResident(req.user) ? ({ recipientResident: { equals: req.user!.id } } as Where) : false
  if (isActive(req.user)) return { recipientUser: { equals: req.user!.id } } as Where
  return false
}

const serverOnly: FieldAccess = () => false

export const Notifications: CollectionConfig = {
  slug: 'notifications',
  admin: {
    group: 'User Management',
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'readAt', 'createdAt'],
    description: 'Your notifications (for example, staff accounts about to expire).',
    // Each person sees only their own list.
    baseFilter: ({ req }) =>
      isResident(req.user)
        ? ({ recipientResident: { equals: req.user!.id } } as Where)
        : req.user
          ? ({ recipientUser: { equals: req.user.id } } as Where)
          : null,
    hidden: ({ user }) => !isActive(user as never),
  },
  defaultSort: '-createdAt',
  access: {
    read: ownNotifications,
    // Only "mark as read"; everything else is written by the server.
    update: ownNotifications,
    create: () => false,
    // Only your own (the Super Admin cannot remove notices meant for someone else).
    delete: ({ req }) => (isSuperAdmin(req.user) ? ({ recipientUser: { equals: req.user!.id } } as Where) : false),
  },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 200, access: { update: serverOnly } },
    { name: 'message', type: 'textarea', maxLength: 2000, access: { update: serverOnly } },
    {
      name: 'category',
      type: 'select',
      required: true,
      defaultValue: 'account',
      index: true,
      options: [...notificationCategories],
      access: { update: serverOnly },
    },
    {
      name: 'link',
      type: 'text',
      maxLength: 500,
      admin: { description: 'Where to go to act on it (a page of this site).' },
      access: { update: serverOnly },
      // A path on this site only ("/kn/…"); "//other-site" and full addresses are refused.
      validate: (value: unknown) =>
        !value || (typeof value === 'string' && /^\/(?![/\\])/.test(value)) ? true : 'Use an address on this site.',
    },
    {
      name: 'language',
      type: 'select',
      options: [
        { label: 'Kannada', value: 'kn' },
        { label: 'English', value: 'en' },
      ],
      admin: { description: 'Language the text was written in.' },
      access: { update: serverOnly },
    },
    { name: 'readAt', type: 'date', index: true, admin: { position: 'sidebar' } },
    {
      name: 'recipientUser',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      access: { update: serverOnly },
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'recipientResident',
      type: 'relationship',
      relationTo: 'residents',
      index: true,
      access: { update: serverOnly },
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      // One notice per subject (e.g. "expiry reminder for user 12 on 2026-12-01"), so a repeated
      // daily run never sends the same reminder twice.
      name: 'dedupeKey',
      type: 'text',
      unique: true,
      access: { read: serverOnly, update: serverOnly },
      admin: { hidden: true },
    },
  ],
}
