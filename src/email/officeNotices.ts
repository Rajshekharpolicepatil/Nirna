import type { Payload } from 'payload'

import { renderEmail } from './layout'
import { getSiteName, siteUrl } from './texts'

/**
 * Short emails to the Panchayat office (EMAIL_NOTIFY_TO; several addresses separated by
 * commas) when something waits in the admin. In English, like the admin. They carry as little
 * personal data as possible — the button opens the record in the admin (sign-in needed). The
 * existing website notifications are unchanged; these come on top.
 */
export const officeRecipients = (): string[] =>
  (process.env.EMAIL_NOTIFY_TO ?? '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean)

export type OfficeNotice = { subject: string; heading: string; body: string; path: string; button?: string }

/** Sends the notice; never throws (a failed notice must not break what triggered it). */
export async function notifyOffice(payload: Payload, notice: OfficeNotice): Promise<boolean> {
  const to = officeRecipients()
  if (!to.length) return false
  try {
    const siteName = await getSiteName(payload, 'en')
    await payload.sendEmail({
      to,
      subject: `${notice.subject} — ${siteName}`,
      html: renderEmail({
        lang: 'en',
        siteName,
        heading: notice.heading,
        body: notice.body,
        buttonLabel: notice.button ?? 'Open in the admin',
        url: `${siteUrl()}${notice.path}`,
      }),
    })
    return true
  } catch (err) {
    payload.logger.error({ err }, `Office notice "${notice.subject}" could not be sent`)
    return false
  }
}

const clip = (text: string, max = 80) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

/** A visitor's suggestion (Suggestions). The suggester's own name and contact stay in the admin. */
export const suggestionNotice = (s: { id: number; placeName: string; location?: string | null }): OfficeNotice => ({
  subject: 'New suggestion from the website',
  heading: 'A visitor sent a suggestion',
  body: `Suggested place: “${clip(s.placeName)}”${s.location ? ` (${clip(s.location, 60)})` : ''}.\n\nPlease review it in the admin under Suggestions. Nothing is published until you decide.`,
  path: `/admin/collections/content-submissions/${s.id}`,
})

/** A resident's deletion request: it needs the Super Admin's decision (with a reason). */
export const deletionRequestNotice = (residentId: number): OfficeNotice => ({
  subject: 'Account deletion request',
  heading: 'A resident asked for their account to be deleted',
  body: 'Open the account in the admin and choose Approve or Reject in "Account deletion request" (a reason is required). The resident can still sign in until you decide.',
  path: `/admin/collections/residents/${residentId}`,
})

/** A staff account's access ends within the reminder period (the Super Admins also get a website notification). */
export const accessExpiringNotice = (u: { id: number; name: string; date: string; modules: string }): OfficeNotice => ({
  subject: `Staff access ends soon: ${u.name}`,
  heading: 'Staff access ends soon',
  body: `${u.name} loses access on ${u.date} (India time).\nModules: ${u.modules}.\n\nExtend or remove the expiry date on their account if needed.`,
  path: `/admin/collections/users/${u.id}`,
})

/** The scheduled news collection had problems (details — never keys — are in Sync History). */
export const syncProblemNotice = (r: {
  logId: number
  status: 'partial' | 'failed'
  sources: { sourceName: string; status: string }[]
  otherErrors: number
}): OfficeNotice => {
  const troubled = r.sources.filter((s) => s.status !== 'success').map((s) => `• ${s.sourceName}: ${s.status}`)
  if (r.otherErrors) troubled.push(`• ${r.otherErrors} other problem(s) before the sources ran`)
  return {
    subject: r.status === 'failed' ? 'News sync failed' : 'News sync partly failed',
    heading: r.status === 'failed' ? 'The daily news collection failed' : 'The daily news collection had problems',
    body: `${troubled.join('\n') || 'See the details in Sync History.'}\n\nThe details are in Sync History. Fix the source settings (or wait for the provider) — the next run is tomorrow at about 6:00 AM, or press "Sync now".`,
    path: `/admin/collections/news-sync-logs/${r.logId}`,
  }
}

/**
 * A resident sent feedback, a project suggestion or a complaint (Phase 2). No resident text or
 * name in the email: the office reads it in the admin (sign-in needed).
 */
export const submissionNotice = (s: { id: number; reference: string; kindLabel: string }): OfficeNotice => ({
  subject: `New ${s.kindLabel.toLowerCase()} ${s.reference}`,
  heading: `A resident sent ${s.kindLabel.toLowerCase()}`,
  body: `Reference ${s.reference}.\n\nOpen it in the admin under Resident Services to read it, reply to the resident or add internal notes.`,
  path: `/admin/collections/resident-submissions/${s.id}`,
})

/**
 * The daily complaint check found complaints past their deadlines (Phase 2, D8). References only;
 * the office opens the "Overdue" view in the admin.
 */
export const overdueComplaintsNotice = (references: string[]): OfficeNotice => ({
  subject: `${references.length} complaint${references.length === 1 ? ' is' : 's are'} overdue`,
  heading: 'Complaints past their deadline',
  body: `These complaints have passed their response or resolution deadline:\n\n${references.slice(0, 50).join('\n')}${
    references.length > 50 ? `\n…and ${references.length - 50} more` : ''
  }\n\nOpen Resident Services in the admin to see them (saved view "Overdue complaints").`,
  path: '/admin/collections/resident-submissions?where[overdue][equals]=true',
})
