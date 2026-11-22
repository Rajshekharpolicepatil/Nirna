import type { Payload } from 'payload'

import { fill, renderEmail } from '@/email/layout'
import { getSiteName, siteUrl } from '@/email/texts'
import type { Locale } from '@/i18n/config'
import { residentServicesNoticesEn } from '@/seed/residentServicesTexts'

import type { NoticeEvent } from './notices'

/**
 * Phase 2, Stage 2.6 (D11): a short email copy of a website notice about the resident's OWN
 * submission — only when more information is needed, a reply was added, or it was resolved /
 * answered. The email holds no submission text (only the notice's title and a link), so nothing
 * private sits in a mailbox.
 *
 * Sent only:
 * - when the website notice was really created (the resident's topic choice and the "never twice"
 *   key decide that first);
 * - after the change that caused it is saved: the notice is read back on a separate connection,
 *   and if it never appears (the change was undone), nothing is sent;
 * - to an active, confirmed account that has not switched email copies off.
 * Addresses reserved for tests are never emailed (the email adapter's guard).
 */
export const EMAIL_EVENTS: readonly NoticeEvent[] = ['infoRequested', 'replied', 'resolved', 'responded']

type Group = Record<string, string | null | undefined>

const WAIT_STEPS = 20
const WAIT_MS = 500

/** Run after the response when inside a request (Next.js `after`), otherwise straight away. */
async function later(task: () => Promise<void>) {
  try {
    const { after } = await import('next/server')
    after(task)
  } catch {
    void task()
  }
}

export async function sendEmailCopy(payload: Payload, noticeId: number) {
  for (let i = 0; i < WAIT_STEPS; i++) {
    // No `req`: a separate connection only sees the notice once its change is saved for good.
    const notice = await payload
      .findByID({ collection: 'notifications', id: noticeId, depth: 0, overrideAccess: true, disableErrors: true })
      .catch(() => null)
    if (notice) {
      const residentId = typeof notice.recipientResident === 'object' ? notice.recipientResident?.id : notice.recipientResident
      if (!residentId) return false
      const resident = await payload.findByID({ collection: 'residents', id: residentId, depth: 0, overrideAccess: true, disableErrors: true })
      if (!resident || resident.accountStatus !== 'active' || !resident._verified || resident.emailUpdates === false) return false
      const language: Locale = notice.language === 'en' ? 'en' : 'kn'
      const [global, siteName] = await Promise.all([
        payload
          .findGlobal({ slug: 'resident-services-notices', locale: language, fallbackLocale: language === 'kn' ? 'en' : 'kn', depth: 0 })
          .catch(() => null),
        getSiteName(payload, language),
      ])
      const w = ((global as { emails?: Group } | null)?.emails ?? {}) as Group
      const en = residentServicesNoticesEn.emails as Group
      const pick = (key: string) => w[key] || en[key] || ''
      await payload.sendEmail({
        to: resident.email,
        subject: notice.title,
        html: renderEmail({
          lang: language,
          siteName,
          heading: notice.title,
          body: `${fill(pick('greeting'), { name: resident.name || '' })}\n\n${pick('body')}`,
          buttonLabel: pick('button'),
          url: `${siteUrl()}${notice.link ?? ''}`,
          note: pick('note') || undefined,
        }),
      })
      return true
    }
    await new Promise((r) => setTimeout(r, WAIT_MS))
  }
  return false
}

/** Queue the email copy of a notice just created inside a save (see above). */
export function queueEmailCopy(payload: Payload, noticeId: number) {
  return later(async () => {
    try {
      await sendEmailCopy(payload, noticeId)
    } catch (error) {
      // Never the address or the text: only that it failed.
      payload.logger.error(`Email copy of notice ${noticeId} could not be sent: ${(error as Error).message}`)
    }
  })
}
