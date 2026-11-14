import type { CollectionConfig } from 'payload'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

import { superAdminOnly } from '@/access'

export const auditActions = [
  { label: 'Article created', value: 'article.created' },
  { label: 'Article edited', value: 'article.edited' },
  { label: 'Article published', value: 'article.published' },
  { label: 'Article unpublished', value: 'article.unpublished' },
  { label: 'Article deleted', value: 'article.deleted' },
  { label: 'Article restored', value: 'article.restored' },
  { label: 'Article permanently deleted', value: 'article.purged' },
  { label: 'External article imported', value: 'external.imported' },
  { label: 'External article approved', value: 'external.approved' },
  { label: 'External article rejected', value: 'external.rejected' },
  { label: 'Source enabled', value: 'source.enabled' },
  { label: 'Source disabled', value: 'source.disabled' },
  { label: 'Sync started', value: 'sync.started' },
  { label: 'Sync completed', value: 'sync.completed' },
] as const
export type AuditAction = (typeof auditActions)[number]['value']

/**
 * Who did what, when (News Management). Append-only: entries are written by server hooks and
 * the sync; no one can create, edit or delete them through the admin or the API. Only the
 * Super Admin can read them. Article title/ID are copied in, so entries survive a permanent
 * delete of the article.
 */
export const AuditLog: CollectionConfig = {
  slug: 'audit-log',
  labels: { singular: 'Audit entry', plural: 'Audit log' },
  admin: {
    group: 'News',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'action',
    defaultColumns: ['createdAt', 'action', 'actorLabel', 'articleTitle', 'result'],
  },
  defaultSort: '-createdAt',
  access: {
    read: superAdminOnly,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'action',
          type: 'select',
          required: true,
          index: true,
          options: [...auditActions],
          admin: { width: '40%' },
        },
        {
          name: 'actorType',
          type: 'select',
          required: true,
          options: [
            { label: 'User', value: 'user' },
            { label: 'System (sync)', value: 'system' },
          ],
          admin: { width: '20%' },
        },
        { name: 'actor', type: 'relationship', relationTo: 'users', admin: { width: '40%' } },
      ],
    },
    {
      name: 'actorLabel',
      type: 'text',
      admin: { description: 'Name/email at the time, or “Automatic sync”.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'articleId', type: 'number', index: true, admin: { width: '20%' } },
        { name: 'articleTitle', type: 'text', admin: { width: '50%' } },
        {
          name: 'source',
          type: 'relationship',
          relationTo: 'news-sources',
          admin: { width: '30%' },
        },
      ],
    },
    { name: 'result', type: 'text', admin: { description: 'e.g. new status, counts, error.' } },
  ],
}
