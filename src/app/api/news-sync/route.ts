import { timingSafeEqual } from 'node:crypto'

import config from '@payload-config'
import { getPayload } from 'payload'

import { runAccountMaintenance } from '@/lib/accounts/maintenance'
import { runContentExpiry } from '@/lib/content/expiry'
import { runComplaintChecks } from '@/lib/residentServices/daily'
import { runRetention } from '@/lib/residentServices/privacy'
import { syncAllSources } from '@/lib/newsSync/syncAll'

/** Collecting several sources can take a while; well within Vercel's limit. */
export const maxDuration = 300
export const dynamic = 'force-dynamic'

const sameSecret = (given: string, expected: string) => {
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * The daily 6:00 AM run (Vercel Schedules → this path, see vercel.json): the account check
 * (expired staff, expiry reminders), complaint checks, retention, content expiry (expired
 * content to the Trash, Trash emptied after 30 days) and — only when
 * NEWS_SYNC_ENABLED=true — news collection. Since December 2026 the site shows Village Updates
 * written in the village, so the outside news fetch is off by default (its code and settings are
 * kept, and can be switched back on with that variable).
 * Only callers with `Authorization: Bearer <CRON_SECRET>` are accepted; without CRON_SECRET
 * configured the endpoint refuses everything. Nothing secret is returned.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const auth = request.headers.get('authorization') ?? ''
  if (!secret || secret.length < 16 || !sameSecret(auth, `Bearer ${secret}`)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const payload = await getPayload({ config })
  // Daily account check first (expired staff, 7-day reminders). It never blocks the news run.
  const accounts = await runAccountMaintenance(payload).catch((err) => {
    payload.logger.error({ err }, 'Daily account check failed')
    return null
  })
  // Then the daily complaint check (overdue flags, office summary, closing after the reopen period).
  const complaints = await runComplaintChecks(payload).catch((err) => {
    payload.logger.error({ err }, 'Daily complaint check failed')
    return null
  })
  // Then the approved retention rules (anonymise old finished submissions, remove old notices).
  const retention = await runRetention(payload).catch((err) => {
    payload.logger.error({ err }, 'Daily retention check failed')
    return null
  })
  // Then content expiry: expired updates, events and announcements to the Trash; old Trash emptied.
  const content = await runContentExpiry(payload).catch((err) => {
    payload.logger.error({ err }, 'Daily content expiry failed')
    return null
  })
  if (process.env.NEWS_SYNC_ENABLED !== 'true') {
    return Response.json({ accounts, complaints, retention, content, news: { status: 'off' } })
  }
  const result = await syncAllSources(payload, {
    trigger: 'schedule',
    executionId: request.headers.get('ce-id') ?? undefined,
  })
  return Response.json({
    accounts,
    complaints,
    retention,
    content,
    news:
      result.status === 'skipped'
        ? { status: 'skipped', reason: result.reason }
        : { status: result.status, sources: result.sources.length, ...result.totals },
  })
}
