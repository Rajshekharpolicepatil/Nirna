import {
  type Access,
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type FieldAccess,
  type Where,
} from 'payload'

import { assignedToField, can, fieldNeeds, hiddenUnlessModule, moduleAccess, publishGuard, staffAccess } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { slugField } from '@/fields'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { sendAnnouncementNotices } from '@/lib/announcements/deliver'
import { writeAudit } from '@/lib/audit'
import { ANNOUNCEMENT_CATEGORIES, EMERGENCY_MAX_DAYS, isLive } from '@/lib/development/announcements'
import { withContentWorkflow } from '@/lib/content/workflow'

/**
 * Announcements and emergency alerts (Phase 3, Stage 3.5). Drafts until published; the public sees
 * a published announcement from its "publish from" moment (checked when read — D12) until it
 * expires; the next daily run then moves it to the Trash (lib/content/expiry.ts). Residents get one notice when it first goes live
 * (D11). Emergency alerts need Announcements → Publish even to draft, must expire within
 * EMERGENCY_MAX_DAYS, are shown as a site-wide banner while live, and are audited.
 */
const MODULE = 'announcements' as const
const guard = publishGuard(MODULE)
const audit = auditRecord(MODULE, 'announcements', 'title')
const internal: FieldAccess = fieldNeeds(MODULE, 'view')
const serverOnly = { create: () => false, update: () => false }
const fail = (message: string, status = 400): never => {
  throw new APIError(message, status, undefined, true)
}

/** What the public may read: published, and its time has come (computed on every request). */
export const publicAnnouncements = (now = new Date()): Where => ({
  and: [{ _status: { equals: 'published' } }, { liveFrom: { less_than_equal: now.toISOString() } }],
})

const base = moduleAccess(MODULE)
const read: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  const scoped = staffAccess(req.user, MODULE, 'view')
  if (scoped === false) return publicAnnouncements()
  return scoped === true ? true : { or: [publicAnnouncements(), scoped] }
}

const announcementRules: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  const original = (originalDoc ?? {}) as Record<string, unknown>
  const eff = { ...original, ...data } as Record<string, unknown>
  const superAdmin = isSuperAdmin(req.user)
  // Emergency alerts: Publish holders only, even for a draft.
  if (eff.category === 'emergency' && req.user && !superAdmin && !can(req.user, MODULE, 'publish')) {
    fail('Emergency alerts need the Announcements → Publish permission.', 403)
  }
  const from = eff.publishFrom ? new Date(eff.publishFrom as string) : null
  const until = eff.expiresAt ? new Date(eff.expiresAt as string) : null
  if (from && until && until <= from) fail('The expiry must be after the "publish from" time.')
  if (eff.category === 'emergency') {
    if (!until) fail(`Emergency alerts need an expiry (at most ${EMERGENCY_MAX_DAYS} days).`)
    const start = from ?? new Date()
    if (until!.getTime() - start.getTime() > EMERGENCY_MAX_DAYS * 24 * 3600_000) fail(`Emergency alerts can stay live for at most ${EMERGENCY_MAX_DAYS} days.`)
  }

  // Server-kept fields come from the PUBLISHED record (the draft history may lack them), never
  // from the browser.
  const main =
    operation === 'update' && original.id
      ? ((await req.payload.findByID({ collection: 'announcements', id: original.id as number, draft: false, depth: 0, overrideAccess: true, req, disableErrors: true })) as Record<string, unknown> | null)
      : null
  for (const key of ['noticesSentAt', 'liveFrom', 'issuedByRole'] as const) data[key] = main?.[key] ?? null

  const publishing = data._status === 'published' && !req.context.savingDraft
  if (publishing) {
    data.liveFrom = from ? from.toISOString() : ((main?.liveFrom as string | null) ?? new Date().toISOString())
    data.issuedByRole = superAdmin || !req.user ? 'super-admin' : 'staff'
    if (!data.noticesSentAt && isLive({ publishFrom: data.liveFrom as string, expiresAt: until?.toISOString() })) {
      data.noticesSentAt = new Date().toISOString()
      req.context.announcementNotices = true
    }
    if (eff.category === 'emergency' && main?._status !== 'published') req.context.emergencyIssued = true
  }
  return data
}

const afterPublish: CollectionAfterChangeHook = async ({ doc, req }) => {
  if (doc._status !== 'published' || req.context.savingDraft) return doc
  if (req.context.emergencyIssued) {
    req.context.emergencyIssued = false
    await writeAudit(
      req.payload,
      req,
      { action: 'announcement.emergency_issued', module: MODULE, targetCollection: 'announcements', recordId: doc.id, recordTitle: typeof doc.title === 'string' ? doc.title : `#${doc.id}`, details: { liveFrom: doc.liveFrom, expiresAt: doc.expiresAt, issuedByRole: doc.issuedByRole } },
      { sameTransaction: true },
    )
  }
  if (req.context.announcementNotices) {
    req.context.announcementNotices = false
    await sendAnnouncementNotices(req.payload, doc.id, req)
  }
  return doc
}

export const Announcements: CollectionConfig = withContentWorkflow({
  slug: 'announcements',
  labels: { singular: 'Announcement', plural: 'Announcements' },
  admin: {
    group: 'Panchayat & Development',
    hidden: hiddenUnlessModule(MODULE),
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'publishFrom', 'expiresAt', '_status'],
    description: 'Notices to the village. Published ones appear from their "publish from" time; residents are told once. Emergency alerts show as a banner on every page.',
  },
  versions: { drafts: true, maxPerDoc: 20 },
  enableQueryPresets: true,
  defaultSort: '-liveFrom',
  access: { ...base, read },
  hooks: {
    beforeOperation: [guard.beforeOperation],
    beforeChange: [guard.beforeChange, announcementRules],
    afterChange: [...revalidateHooks.afterChange, audit.afterChange, afterPublish],
    afterDelete: [...revalidateHooks.afterDelete, audit.afterDelete],
  },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true, maxLength: 160 },
    slugField('title', { fallback: () => `announcement-${Date.now().toString(36)}` }),
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Content',
          fields: [
            {
              name: 'category',
              type: 'select',
              required: true,
              defaultValue: 'general',
              index: true,
              options: [...ANNOUNCEMENT_CATEGORIES],
              admin: { description: 'Emergency alerts need Publish permission, must expire within 7 days, and are shown on every page while live.' },
            },
            { name: 'summary', type: 'textarea', localized: true, maxLength: 300, admin: { description: 'One or two sentences: shown in lists, the banner and the residents’ notice.' } },
            { name: 'body', type: 'richText', localized: true },
          ],
        },
        {
          label: 'Timing & notice',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'publishFrom',
                  type: 'date',
                  admin: { width: '50%', date: { pickerAppearance: 'dayAndTime', timeIntervals: 15 }, description: 'Empty = as soon as it is published.' },
                },
                { name: 'expiresAt', label: 'Expires', type: 'date', index: true, admin: { width: '50%', date: { pickerAppearance: 'dayAndTime', timeIntervals: 15 }, description: 'Then it leaves the live list. At the next morning run it moves to the Trash; deleted for good 30 days later.' } },
              ],
            },
            {
              // Village Calendar (December 2026): a notice about a day (water cut, power shutdown…)
              // also shows on the calendar, on that day, while the notice is live.
              type: 'row',
              fields: [
                { name: 'calendarDate', label: 'Show in the calendar on', type: 'date', index: true, admin: { width: '50%', date: { pickerAppearance: 'dayAndTime', timeIntervals: 15 }, description: 'Optional: the day (and time) it is about, e.g. the day of a water cut.' } },
                { name: 'calendarEndDate', label: 'Until', type: 'date', admin: { width: '50%', date: { pickerAppearance: 'dayAndTime', timeIntervals: 15 }, description: 'Optional: when it ends, if not the same day.' }, validate: (value: unknown, { data }: { data: Record<string, unknown> }) => !value || !data?.calendarDate || new Date(value as string) >= new Date(data.calendarDate as string) ? true : 'Must be after the calendar date.' },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'liveFrom', label: 'Visible from', type: 'date', index: true, access: serverOnly, admin: { readOnly: true, width: '33%', date: { pickerAppearance: 'dayAndTime' } } },
                { name: 'noticesSentAt', label: 'Residents notified', type: 'date', access: { read: internal, ...serverOnly }, admin: { readOnly: true, width: '33%', date: { pickerAppearance: 'dayAndTime' } } },
                {
                  name: 'issuedByRole',
                  label: 'Issued by',
                  type: 'select',
                  options: [
                    { label: 'Super Admin', value: 'super-admin' },
                    { label: 'Panchayat staff', value: 'staff' },
                  ],
                  access: serverOnly,
                  admin: { readOnly: true, width: '34%', description: 'The role (never the person) shown on emergency alerts.' },
                },
              ],
            },
          ],
        },
      ],
    },
    { name: 'internalNotes', type: 'textarea', access: { read: internal }, admin: { position: 'sidebar' } },
    assignedToField,
  ],
})
