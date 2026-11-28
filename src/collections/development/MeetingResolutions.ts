import { type Access, APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook, type CollectionConfig, type Where } from 'payload'

import { can, hiddenUnlessModule, staffAccess } from '@/access/permissions'
import { isSuperAdmin } from '@/access/roles'
import { auditRecord } from '@/hooks/auditTrail'
import { revalidateHooks } from '@/hooks/revalidateSite'
import { writeAudit } from '@/lib/audit'
import { RESOLUTION_DECISIONS } from '@/lib/development/meetings'

/**
 * Resolutions of a meeting (Phase 3, Stage 3.4). Public only once their meeting is published AND
 * its minutes are approved (decision D9); may name the development projects they concern, and are
 * then shown on those project pages too. Staff work within their Meetings scope (through the meeting).
 */
const MODULE = 'meetings' as const
const fail = (message: string, status = 400): never => {
  throw new APIError(message, status, undefined, true)
}
const idOf = (v: unknown) => (typeof v === 'object' && v ? (v as { id: number }).id : (v as number | null | undefined)) ?? null

/** A Meetings scope filter, written for this collection (`meeting.<field>`). */
const viaMeeting = (where: Where | boolean): Where | boolean =>
  typeof where === 'boolean' ? where : (Object.fromEntries(Object.entries(where).map(([k, v]) => [`meeting.${k}`, v])) as Where)

export const PUBLIC_RESOLUTIONS: Where = { and: [{ 'meeting._status': { equals: 'published' } }, { 'meeting.minutesStatus': { equals: 'approved' } }] }

const read: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  const staff = viaMeeting(staffAccess(req.user, MODULE, 'view'))
  if (staff === false) return PUBLIC_RESOLUTIONS
  return staff === true ? true : { or: [PUBLIC_RESOLUTIONS, staff] }
}

const resolutionRules: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const meetingId = idOf(data.meeting ?? originalDoc?.meeting)
  if (!meetingId) fail('Choose the meeting this resolution belongs to.')
  const meeting = await req.payload.findByID({ collection: 'meetings', id: meetingId!, depth: 0, overrideAccess: true, req, disableErrors: true })
  if (!meeting) fail('Choose the meeting this resolution belongs to.')
  if (meeting!.status !== 'held') fail('Resolutions can be added once the meeting is held.')
  if (req.user && !isSuperAdmin(req.user)) {
    // Within the person's own Meetings scope.
    const scope = staffAccess(req.user, MODULE, 'create', 'edit')
    const ok =
      scope !== false &&
      (await req.payload.count({ collection: 'meetings', where: scope === true ? { id: { equals: meetingId } } : { and: [{ id: { equals: meetingId } }, scope] }, overrideAccess: true, req })).totalDocs > 0
    if (!ok) fail('You can only add resolutions to meetings you work on.', 403)
    // Approved minutes are final; only Publish-holders (who approve them) may still change resolutions.
    if (meeting!.minutesStatus === 'approved' && !can(req.user, MODULE, 'publish')) fail('The minutes of this meeting are approved: its resolutions are locked.', 403)
  }
  return data
}

const resolutionAudit: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create') return doc
  await writeAudit(
    req.payload,
    req,
    {
      action: 'meeting.resolution_added',
      module: MODULE,
      targetCollection: 'meeting-resolutions',
      recordId: doc.id,
      recordTitle: typeof doc.title === 'string' ? doc.title : `#${doc.id}`,
      details: { meeting: idOf(doc.meeting), relatedProjects: ((doc.relatedProjects ?? []) as unknown[]).map(idOf) },
    },
    { sameTransaction: true },
  )
  return doc
}

const audit = auditRecord(MODULE, 'meeting-resolutions', 'title')

export const MeetingResolutions: CollectionConfig = {
  slug: 'meeting-resolutions',
  labels: { singular: 'Meeting resolution', plural: 'Meeting resolutions' },
  admin: {
    group: 'Panchayat & Development',
    hidden: hiddenUnlessModule(MODULE),
    useAsTitle: 'title',
    defaultColumns: ['number', 'title', 'meeting', 'decision', 'updatedAt'],
    description: 'Decisions taken at a held meeting. Public once the meeting’s minutes are approved; shown on the projects they name.',
  },
  defaultSort: 'number',
  access: {
    read,
    create: (({ req }) => can(req.user, MODULE, 'create') || can(req.user, MODULE, 'edit')) as Access,
    update: (({ req }) => (isSuperAdmin(req.user) ? true : viaMeeting(staffAccess(req.user, MODULE, 'edit')))) as Access,
    delete: (({ req }) => (isSuperAdmin(req.user) ? true : viaMeeting(staffAccess(req.user, MODULE, 'delete')))) as Access,
  },
  hooks: {
    beforeChange: [resolutionRules],
    afterChange: [...revalidateHooks.afterChange, audit.afterChange, resolutionAudit],
    afterDelete: [...revalidateHooks.afterDelete, audit.afterDelete],
  },
  fields: [
    { name: 'meeting', type: 'relationship', relationTo: 'meetings', required: true, index: true, filterOptions: { status: { equals: 'held' } } },
    {
      type: 'row',
      fields: [
        { name: 'number', label: 'Resolution number', type: 'text', maxLength: 30, admin: { width: '50%', description: 'As in the minutes, e.g. 3/2026-27.' } },
        { name: 'decision', type: 'select', required: true, defaultValue: 'passed', options: [...RESOLUTION_DECISIONS], admin: { width: '50%' } },
      ],
    },
    { name: 'title', type: 'text', required: true, localized: true, maxLength: 200 },
    { name: 'text', label: 'Resolution text', type: 'textarea', localized: true, maxLength: 4000 },
    {
      name: 'relatedProjects',
      label: 'Development projects this concerns',
      type: 'relationship',
      relationTo: 'development-projects',
      hasMany: true,
      index: true,
      admin: { description: 'Shown on those project pages (published projects only).' },
    },
  ],
}
