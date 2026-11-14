import { timingSafeEqual } from 'node:crypto'

import config from '@payload-config'
import { getPayload } from 'payload'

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
 * Scheduled news collection (Vercel Schedules → this path, see vercel.json).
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
  const result = await syncAllSources(payload, {
    trigger: 'schedule',
    executionId: request.headers.get('ce-id') ?? undefined,
  })
  return Response.json(
    result.status === 'skipped'
      ? { status: 'skipped', reason: result.reason }
      : { status: result.status, sources: result.sources.length, ...result.totals },
  )
}
