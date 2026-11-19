'use server'

import { revalidatePath } from 'next/cache'

import { asSuperAdmin } from '@/auth/adminSession'
import { syncAllSources } from '@/lib/newsSync/syncAll'

export type ActionResult = { ok: true; message: string } | { ok: false; message: string }

const denied: ActionResult = { ok: false, message: 'Only the Super Admin can do this.' }

/**
 * "Sync now" (above the News Sources and Sync History lists): collect from every enabled source
 * immediately, with the same safeguards as the daily run. Re-checks on the server that the Super
 * Admin is asking.
 */
export async function syncNow(): Promise<ActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  try {
    const r = await syncAllSources(ctx.payload, { trigger: 'manual' })
    if (r.status === 'skipped') return { ok: false, message: `${r.reason}. Try again in a few minutes.` }
    revalidatePath('/admin', 'layout')
    if (r.sources.length === 0) return { ok: true, message: 'No sources are enabled. Enable one under News Sources.' }
    const t = r.totals
    const text = `${r.sources.length} source(s) checked: ${t.fetched} fetched, ${t.imported} new (${t.published} published, ${t.heldForReview} for review), ${t.duplicates} duplicates skipped.`
    return r.status === 'success' ? { ok: true, message: text } : { ok: false, message: `${text} Some sources had errors — see Sync History.` }
  } catch {
    return { ok: false, message: 'The sync could not run. See Sync History for details.' }
  }
}
