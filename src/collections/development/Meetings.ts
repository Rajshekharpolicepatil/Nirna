import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionConfig,
  type FieldAccess,
} from 'payload'

import { assignedToField, can, fieldNeeds, hiddenUnlessModule, moduleAccess, publishGuard } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { slugField } from '@/fields'
import { auditRecord } from '@/hooks/auditTrail'
import { noticeKeyOf, notifyMeetingResidents } from '@/hooks/meetingNotices'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { writeAudit } from '@/lib/audit'
import {
  canMoveMeeting,
  MEETING_STATUSES,
  MEETING_TYPES,
  type MeetingStatus,
  MINUTES_STATUSES,
  type MinutesStatus,
  quorumMet,
} from '@/lib/development/meetings'
import { withContentWorkflow } from '@/lib/content/workflow'

/**
 * Gram Sabha and Panchayat meetings (Phase 3, Stage 3.4). A meeting is a draft until its notice is
 * PUBLISHED (Meetings → Publish); then residents are told. Minutes stay internal until approved —
 * also a Publish step (decision D9) — and only approved minutes (and their resolutions) are public.
 * Attendance is recorded as counts only, never names (D8). Department scope as for projects (D13).
 */
const MODULE = 'meetings' as const
const guard = publishGuard(MODULE)
const audit = auditRecord(MODULE, 'meetings', 'title')
const internal: FieldAccess = fieldNeeds(MODULE, 'view')
const serverOnly = { create: () => false, update: () => false }
const fail = (message: string, status = 400): never => {
  throw new APIError(message, status, undefined, true)
}
/** True when a rich-text value holds any words. */
export const hasText = (value: unknown) => /"text":"[^"]*[^"\s]/.test(JSON.stringify(value ?? ''))
/** Minutes: staff who can view meetings always; everyone else only once they are approved. */
const minutesRead: FieldAccess = ({ req, doc }) => can(req.user, MODULE, 'view') || (doc as { minutesStatus?: string } | undefined)?.minutesStatus === 'approved'
const COUNTS = ['attendeesCount', 'quorumRequired', 'membersPresent', 'membersTotal'] as const

const meetingRules: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  const original = (originalDoc ?? {}) as Record<string, unknown>
  const eff = { ...original, ...data } as Record<string, unknown>
  const superAdmin = isSuperAdmin(req.user)
  const mayPublish = superAdmin || can(req.user, MODULE, 'publish')
  // Server-recorded fields are never taken from the browser.
  for (const key of ['noticePublishedAt', 'noticeKey', 'minutesApprovedAt', 'minutesApprovedBy']) delete data[key]

  // Status moves (the Super Admin may correct a mistake).
  const from = (original.status as MeetingStatus | undefined) ?? 'scheduled'
  const to = (eff.status as MeetingStatus | undefined) ?? 'scheduled'
  if (operation === 'update' && to !== from && !canMoveMeeting(from, to) && !superAdmin) fail(`A meeting cannot move from "${from}" to "${to}".`)
  if (operation === 'create' && (to === 'held' || to === 'cancelled') && !superAdmin) fail('A new meeting starts as scheduled.')
  const startsAt = eff.startsAt ? new Date(eff.startsAt as string) : null
  if (!startsAt || Number.isNaN(startsAt.getTime())) fail('Enter the date and time of the meeting.')
  if (to === 'held' && startsAt! > new Date()) fail('A meeting can be marked held only after it has started.')
  if ((to === 'postponed' || to === 'cancelled') && to !== from && !String(eff.statusNote ?? '').trim()) {
    fail(to === 'postponed' ? 'Give the reason for the postponement (and the new date, if known).' : 'Give the reason for the cancellation.')
  }

  // Attendance: counts only, once the meeting is held (D8).
  const counts = Object.fromEntries(COUNTS.map((k) => [k, eff[k] as number | null | undefined]))
  if (to !== 'held' && COUNTS.some((k) => counts[k] !== null && counts[k] !== undefined)) fail('Attendance can be recorded once the meeting is held.')
  if (counts.membersPresent != null && counts.membersTotal != null && counts.membersPresent > counts.membersTotal) {
    fail('Members present cannot be more than the total number of members.')
  }

  // Minutes: only for a held meeting; approving them (and changing approved minutes) is a Publish step (D9).
  const minutesFrom = (original.minutesStatus as MinutesStatus | undefined) ?? 'none'
  const minutesTo = (eff.minutesStatus as MinutesStatus | undefined) ?? 'none'
  if (minutesTo !== 'none' && to !== 'held') fail('Minutes can be added once the meeting is held.')
  if (minutesTo !== minutesFrom && (minutesTo === 'approved' || minutesFrom === 'approved') && !mayPublish) {
    fail('Approving minutes needs the Meetings → Publish permission.', 403)
  }
  if (minutesFrom === 'approved' && data.minutes !== undefined && JSON.stringify(data.minutes) !== JSON.stringify(original.minutes) && !mayPublish) {
    fail('These minutes are approved. Only staff with Meetings → Publish can change them.', 403)
  }
  if (minutesTo === 'approved' && minutesFrom !== 'approved') {
    if (!hasText(eff.minutes)) fail('Write the minutes before approving them.')
    Object.assign(data, { minutesApprovedAt: new Date().toISOString(), minutesApprovedBy: req.user?.id ?? null })
  }

  // Publishing the notice: the agenda is needed; the first publish is recorded; residents are told
  // when the published status or date changes (hooks/meetingNotices).
  const publishing = data._status === 'published' && !req.context.savingDraft
  if (publishing) {
    if (!hasText(eff.agenda) && to === 'scheduled') fail('Add the agenda before publishing the meeting notice.')
    if (!original.noticePublishedAt) data.noticePublishedAt = new Date().toISOString()
    const key = noticeKeyOf(to, eff.startsAt)
    if (key && key !== original.noticeKey) {
      data.noticeKey = key
      req.context.meetingNoticeFor = key
    }
  }
  return data
}

/** Meeting steps in the audit trail (on top of the usual created / edited / published entries). */
const meetingAudit: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  const steps: { action: Parameters<typeof writeAudit>[2]['action']; changes?: Record<string, { from: unknown; to: unknown }> }[] = []
  if (operation === 'create') steps.push({ action: 'meeting.scheduled' })
  if (doc.noticePublishedAt && !previousDoc?.noticePublishedAt) steps.push({ action: 'meeting.notice_published' })
  if (operation === 'update' && previousDoc?.status !== doc.status) {
    const action = doc.status === 'postponed' ? 'meeting.postponed' : doc.status === 'cancelled' ? 'meeting.cancelled' : doc.status === 'held' ? 'meeting.held' : null
    if (action) steps.push({ action, changes: { status: { from: previousDoc?.status ?? null, to: doc.status } } })
  }
  if (doc.minutesStatus === 'approved' && previousDoc?.minutesStatus !== 'approved') steps.push({ action: 'meeting.minutes_approved' })
  for (const s of steps) {
    await writeAudit(
      req.payload,
      req,
      { action: s.action, module: MODULE, targetCollection: 'meetings', recordId: doc.id, recordTitle: typeof doc.title === 'string' ? doc.title : `#${doc.id}`, ...(s.changes && { changes: s.changes }) },
      { sameTransaction: true },
    )
  }
  return doc
}

/** A meeting with resolutions or documents is kept (they would be left without a meeting). */
const keepWithRecords: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const [resolutions, documents] = await Promise.all([
    req.payload.count({ collection: 'meeting-resolutions', where: { meeting: { equals: id } }, overrideAccess: true, req }),
    req.payload.count({ collection: 'documents', where: { meeting: { equals: id } }, overrideAccess: true, req }),
  ])
  if (resolutions.totalDocs || documents.totalDocs) fail('Remove this meeting’s resolutions and documents first.', 409)
}

export const Meetings: CollectionConfig = withContentWorkflow({
  slug: 'meetings',
  labels: { singular: 'Meeting', plural: 'Gram Sabha and meetings' },
  admin: {
    group: 'Panchayat & Development',
    hidden: hiddenUnlessModule(MODULE),
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'startsAt', 'status', 'minutesStatus', '_status'],
    description: 'Gram Sabha, Ward Sabha and Panchayat meetings. Publishing the notice tells residents; minutes are public only once approved.',
  },
  versions: { drafts: true, maxPerDoc: 30 },
  enableQueryPresets: true,
  defaultSort: '-startsAt',
  access: moduleAccess(MODULE),
  hooks: {
    beforeOperation: [guard.beforeOperation],
    beforeChange: [guard.beforeChange, meetingRules],
    beforeDelete: [keepWithRecords],
    afterChange: [...revalidateHooks.afterChange, audit.afterChange, meetingAudit, notifyMeetingResidents],
    afterDelete: [...revalidateHooks.afterDelete, audit.afterDelete],
  },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true, maxLength: 160, admin: { description: 'e.g. "Gram Sabha — December 2026"' } },
    slugField('title', { fallback: () => `meeting-${Date.now().toString(36)}` }),
    // Layout only (unnamed tabs keep every field where it is in the database).
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Notice',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'type', type: 'select', required: true, defaultValue: 'gram_sabha', options: [...MEETING_TYPES], admin: { width: '50%' } },
                {
                  name: 'status',
                  type: 'select',
                  // Its own database type (Payload's drafts field "_status" would otherwise clash).
                  enumName: 'enum_meetings_meeting_status',
                  required: true,
                  defaultValue: 'scheduled',
                  index: true,
                  options: [...MEETING_STATUSES],
                  admin: { width: '50%', description: 'Scheduled → Held, Postponed (then rescheduled) or Cancelled.' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'startsAt', label: 'Date and time', type: 'date', required: true, index: true, admin: { width: '50%', date: { pickerAppearance: 'dayAndTime', timeIntervals: 15 } } },
                { name: 'ward', type: 'text', maxLength: 60, admin: { width: '50%', description: 'For a Ward Sabha.' } },
              ],
            },
            { name: 'venue', type: 'text', required: true, localized: true, maxLength: 200 },
            { name: 'agenda', type: 'richText', localized: true, admin: { description: 'Needed before the notice is published.' } },
            {
              name: 'statusNote',
              label: 'Reason for postponement or cancellation',
              type: 'textarea',
              localized: true,
              maxLength: 500,
              admin: { description: 'Shown publicly and sent to residents. Required when postponing or cancelling.' },
            },
          ],
        },
        {
          label: 'Attendance',
          admin: { description: 'Counts and quorum only — never names (decision D8). Once the meeting is held.' },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'attendeesCount', label: 'People present', type: 'number', min: 0, admin: { width: '25%' } },
                { name: 'quorumRequired', label: 'Quorum needed', type: 'number', min: 0, admin: { width: '25%' } },
                { name: 'membersPresent', label: 'Panchayat members present', type: 'number', min: 0, admin: { width: '25%' } },
                { name: 'membersTotal', label: 'Panchayat members (total)', type: 'number', min: 0, admin: { width: '25%' } },
              ],
            },
            {
              name: 'quorumMet',
              type: 'checkbox',
              virtual: true,
              admin: { readOnly: true, description: 'Worked out from the numbers above.' },
              hooks: { afterRead: [({ siblingData }) => quorumMet(siblingData?.attendeesCount, siblingData?.quorumRequired)] },
            },
          ],
        },
        {
          label: 'Minutes & resolutions',
          fields: [
            { name: 'minutes', type: 'richText', localized: true, access: { read: minutesRead } },
            {
              name: 'minutesStatus',
              type: 'select',
              required: true,
              defaultValue: 'none',
              options: [...MINUTES_STATUSES],
              admin: { description: 'Approving needs Meetings → Publish. Only approved minutes (and the resolutions) are public.' },
            },
            {
              type: 'row',
              fields: [
                { name: 'minutesApprovedAt', type: 'date', access: { read: internal, ...serverOnly }, admin: { readOnly: true, width: '50%' } },
                { name: 'minutesApprovedBy', type: 'relationship', relationTo: 'users', access: { read: internal, ...serverOnly }, admin: { readOnly: true, width: '50%' } },
              ],
            },
            { name: 'resolutions', type: 'join', collection: 'meeting-resolutions', on: 'meeting', defaultSort: 'number' },
          ],
        },
        {
          label: 'Documents',
          fields: [
            { name: 'documents', type: 'join', collection: 'documents', on: 'meeting' },
          ],
        },
      ],
    },
    {
      name: 'assignedDepartment',
      label: 'Responsible department',
      type: 'relationship',
      relationTo: 'departments',
      index: true,
      admin: { position: 'sidebar', description: 'Staff with "My department\'s records" see the meetings of their department.' },
    },
    { name: 'noticePublishedAt', label: 'Notice first published', type: 'date', access: serverOnly, admin: { position: 'sidebar', readOnly: true } },
    { name: 'noticeKey', type: 'text', access: { read: internal, ...serverOnly }, admin: { hidden: true } },
    { name: 'internalNotes', type: 'textarea', access: { read: internal }, admin: { position: 'sidebar' } },
    assignedToField,
  ],
})
