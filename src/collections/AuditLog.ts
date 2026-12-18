import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '@/access'
import { hiddenUnlessSuperAdmin } from '@/access/roles'

/** Every kind of entry in the ONE platform-wide audit trail (requirements §11). */
export const auditActions = [
  // News (articles, external items, sources, sync)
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
  // Other content modules (events, places, facilities, map) and media
  { label: 'Record created', value: 'record.created' },
  { label: 'Record edited', value: 'record.edited' },
  { label: 'Record published', value: 'record.published' },
  { label: 'Record unpublished', value: 'record.unpublished' },
  { label: 'Record deleted permanently', value: 'record.deleted' },
  // Content Trash and review (User Management spec §4, §5)
  { label: 'Record moved to the Trash', value: 'record.trashed' },
  { label: 'Record restored from the Trash', value: 'record.restored' },
  { label: 'Submitted for review', value: 'content.submitted' },
  { label: 'Changes requested', value: 'content.changes_requested' },
  { label: 'Media uploaded', value: 'media.uploaded' },
  { label: 'Media changed', value: 'media.edited' },
  { label: 'Media deleted', value: 'media.deleted' },
  // Staff and reporter accounts
  { label: 'Account created', value: 'account.created' },
  { label: 'Invitation sent', value: 'account.invited' },
  { label: 'Invitation accepted', value: 'account.invitation_accepted' },
  { label: 'Account details changed', value: 'account.updated' },
  { label: 'Role changed', value: 'account.role_changed' },
  { label: 'Permissions changed', value: 'account.permissions_changed' },
  { label: 'Permission preset applied', value: 'account.preset_applied' },
  { label: 'Account status changed', value: 'account.status_changed' },
  { label: 'Access expiry changed', value: 'account.expiry_changed' },
  { label: 'Account deleted', value: 'account.deleted' },
  { label: 'Signed out everywhere', value: 'account.sessions_revoked' },
  // Residents
  { label: 'Resident registered', value: 'resident.registered' },
  { label: 'Registered again with an existing email (email sent)', value: 'resident.registration_duplicate' },
  { label: 'Resident email verified', value: 'resident.verified' },
  { label: 'Resident profile updated', value: 'resident.profile_updated' },
  { label: 'Resident status changed', value: 'resident.status_changed' },
  { label: 'Email change requested', value: 'resident.email_change_requested' },
  { label: 'Email changed', value: 'resident.email_changed' },
  { label: 'Deletion requested', value: 'resident.deletion_requested' },
  { label: 'Deletion request cancelled', value: 'resident.deletion_cancelled' },
  { label: 'Deletion approved (anonymised)', value: 'resident.deletion_approved' },
  { label: 'Deletion rejected', value: 'resident.deletion_rejected' },
  // Signing in
  { label: 'Signed in', value: 'auth.login' },
  { label: 'Signed out', value: 'auth.logout' },
  { label: 'Sign-in failed', value: 'auth.login_failed' },
  { label: 'Password reset requested', value: 'auth.password_reset_requested' },
  { label: 'Password reset asked for an address with no account', value: 'auth.password_reset_unknown' },
  { label: 'Password changed', value: 'auth.password_changed' },
  // Data leaving the system
  { label: 'User list exported', value: 'users.exported' },
  // Resident Services (Phase 2). Entries name the submission by its reference, never its text.
  { label: 'Submission sent', value: 'submission.created' },
  { label: 'Submission status changed', value: 'submission.status_changed' },
  { label: 'Submission assigned', value: 'submission.assigned' },
  { label: 'Submission details changed (category, priority, dates)', value: 'submission.updated' },
  { label: 'Reply sent to the resident', value: 'submission.replied' },
  { label: 'Resident provided information', value: 'submission.info_provided' },
  { label: 'Internal note added', value: 'submission.note_added' },
  { label: 'Complaint reopened', value: 'submission.reopened' },
  { label: 'Submission withdrawn', value: 'submission.withdrawn' },
  { label: 'Resolution rated', value: 'submission.rated' },
  { label: 'Submission deleted', value: 'submission.deleted' },
  { label: 'Submission history entry deleted', value: 'submission.update_deleted' },
  { label: 'Complaint flagged overdue (daily check)', value: 'submission.overdue_flagged' },
  { label: 'Place suggestion reviewed', value: 'suggestion.reviewed' },
  { label: 'Submission anonymised (account deleted or retention period)', value: 'submission.anonymised' },
  { label: 'Old notifications removed (retention)', value: 'notifications.cleaned' },
  { label: 'Financial record submitted for approval', value: 'finance.submitted' },
  { label: 'Financial record approved (published)', value: 'finance.approved' },
  { label: 'Financial record rejected', value: 'finance.rejected' },
  { label: 'Financial record withdrawn to draft', value: 'finance.withdrawn' },
  { label: 'Meeting scheduled', value: 'meeting.scheduled' },
  { label: 'Meeting notice published', value: 'meeting.notice_published' },
  { label: 'Meeting postponed', value: 'meeting.postponed' },
  { label: 'Meeting cancelled', value: 'meeting.cancelled' },
  { label: 'Meeting held', value: 'meeting.held' },
  { label: 'Meeting minutes approved', value: 'meeting.minutes_approved' },
  { label: 'Meeting resolution added', value: 'meeting.resolution_added' },
  { label: 'Emergency alert issued', value: 'announcement.emergency_issued' },
  { label: 'Announcement notices sent to residents', value: 'announcement.notices_sent' },
] as const
export type AuditAction = (typeof auditActions)[number]['value']

export const auditModules = [
  { label: 'News', value: 'news' },
  { label: 'Events', value: 'events' },
  { label: 'Places', value: 'places' },
  { label: 'Facilities', value: 'facilities' },
  { label: 'Village map', value: 'map-locations' },
  { label: 'Important phone numbers', value: 'important-contacts' },
  { label: 'Calendar dates', value: 'calendar-dates' },
  { label: 'Media', value: 'media' },
  { label: 'Accounts (staff & reporters)', value: 'accounts' },
  { label: 'Residents', value: 'residents' },
  { label: 'Signing in', value: 'auth' },
  { label: 'Exports', value: 'exports' },
  { label: 'Panchayat feedback', value: 'feedback' },
  { label: 'Project suggestions', value: 'project-suggestions' },
  { label: 'Complaints', value: 'complaints' },
  { label: 'Place suggestions', value: 'suggestions' },
  { label: 'Development projects', value: 'development-projects' },
  { label: 'Finance', value: 'finance' },
  { label: 'Gram Sabha and meetings', value: 'meetings' },
  { label: 'Announcements', value: 'announcements' },
] as const
export type AuditModule = (typeof auditModules)[number]['value']

/**
 * The platform's single audit trail: who did what, to which record, when, and what changed.
 * Append-only — written only by the server; nobody (not even the Super Admin) can create, edit or
 * delete entries through the admin or the API. Only the Super Admin can read them. Passwords,
 * tokens and other secrets are never stored (see lib/audit). Old entries are removed after the
 * retention period by the daily run.
 */
export const AuditLog: CollectionConfig = {
  slug: 'audit-log',
  labels: { singular: 'Activity entry', plural: 'Activity log' },
  admin: {
    group: 'Users & Access',
    hidden: hiddenUnlessSuperAdmin,
    useAsTitle: 'action',
    defaultColumns: ['createdAt', 'action', 'actorLabel', 'module', 'recordTitle', 'result'],
    listSearchableFields: ['actorLabel', 'recordTitle', 'result'],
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
        { name: 'action', type: 'select', required: true, index: true, options: [...auditActions], admin: { width: '40%' } },
        { name: 'module', type: 'select', index: true, options: [...auditModules], admin: { width: '30%' } },
        {
          name: 'actorType',
          type: 'select',
          required: true,
          options: [
            { label: 'Staff / Super Admin / reporter', value: 'user' },
            { label: 'Resident', value: 'resident' },
            { label: 'System', value: 'system' },
          ],
          admin: { width: '30%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'actor', type: 'relationship', relationTo: 'users', index: true, admin: { width: '35%' } },
        { name: 'actorResident', type: 'relationship', relationTo: 'residents', index: true, admin: { width: '35%' } },
        { name: 'actorLabel', type: 'text', admin: { width: '30%', description: 'Name/email at the time.' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'targetCollection', type: 'text', admin: { width: '25%' } },
        { name: 'recordId', type: 'number', index: true, admin: { width: '20%' } },
        { name: 'recordTitle', type: 'text', admin: { width: '55%' } },
      ],
    },
    { name: 'source', type: 'relationship', relationTo: 'news-sources' },
    { name: 'result', type: 'text', admin: { description: 'Short summary, e.g. the new status.' } },
    {
      name: 'changes',
      type: 'json',
      admin: { description: 'Changed fields: previous and new values (secrets removed).' },
    },
    {
      name: 'details',
      type: 'json',
      admin: { description: 'Context, e.g. the assignment or Super Admin acting on a staff record.' },
    },
    {
      // One-way hash of the network address (failed sign-in limits); never the address itself.
      name: 'ipHash',
      type: 'text',
      index: true,
      admin: { hidden: true },
    },
  ],
}
