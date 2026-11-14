'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { getPayload, type Payload, type TypedUser } from 'payload'

import { isSuperAdmin } from '@/access/roles'
import { syncAllSources } from '@/lib/newsSync/syncAll'

export type ActionResult = { ok: true; message: string } | { ok: false; message: string }

/**
 * Super Admin actions for News Management and Reporter Management. Each one re-checks on the
 * server who is asking (session cookie) and then runs WITH access control as that user, so a
 * forged request from anyone else fails twice over.
 */
async function asSuperAdmin(): Promise<{ payload: Payload; user: TypedUser } | null> {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return user && isSuperAdmin(user) ? { payload, user } : null
}

const validId = (id: unknown): id is number => Number.isInteger(id) && (id as number) > 0
const done = (message: string): ActionResult => {
  revalidatePath('/admin', 'layout')
  return { ok: true, message }
}
const denied: ActionResult = { ok: false, message: 'Only the Super Admin can do this.' }

const STATUS_CHANGES = {
  publish: { status: 'published', message: 'Published.' },
  unpublish: { status: 'unpublished', message: 'Unpublished — no longer on the website.' },
  approve: { status: 'published', message: 'Approved and published.' },
  reject: { status: 'archived', message: 'Rejected — kept as archived, not on the website.' },
  draft: { status: 'draft', message: 'Moved back to drafts.' },
} as const

export type StatusChange = keyof typeof STATUS_CHANGES

export async function changeNewsStatus(id: number, change: StatusChange): Promise<ActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  const target = STATUS_CHANGES[change]
  if (!validId(id) || !target) return { ok: false, message: 'Unknown request.' }
  try {
    if (change === 'approve' || change === 'reject') {
      // Only items still waiting for review (a stale page must not republish a rejected item).
      const current = await ctx.payload.findByID({ collection: 'news', id, depth: 0, overrideAccess: false, user: ctx.user })
      if (current.status !== 'pending-review') {
        return { ok: false, message: 'This article is no longer waiting for review. Refresh the page.' }
      }
    }
    await ctx.payload.update({
      collection: 'news',
      id,
      data: { status: target.status },
      overrideAccess: false,
      user: ctx.user,
    })
    return done(target.message)
  } catch {
    return { ok: false, message: 'The article could not be updated.' }
  }
}

export async function trashNews(id: number): Promise<ActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(id)) return { ok: false, message: 'Unknown article.' }
  try {
    await ctx.payload.update({
      collection: 'news',
      id,
      data: { deletedAt: new Date().toISOString() },
      overrideAccess: false,
      user: ctx.user,
    })
    return done('Moved to Deleted. It is no longer on the website.')
  } catch {
    return { ok: false, message: 'The article could not be deleted.' }
  }
}

export async function restoreNews(id: number): Promise<ActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(id)) return { ok: false, message: 'Unknown article.' }
  try {
    await ctx.payload.update({
      collection: 'news',
      id,
      trash: true,
      data: { deletedAt: null },
      overrideAccess: false,
      user: ctx.user,
    })
    return done('Restored as Unpublished. Publish it when ready.')
  } catch {
    return { ok: false, message: 'The article could not be restored.' }
  }
}

/** Permanent delete — only from Deleted (the Trash), never for a live article. */
export async function purgeNews(id: number): Promise<ActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(id)) return { ok: false, message: 'Unknown article.' }
  try {
    const found = await ctx.payload.find({
      collection: 'news',
      trash: true,
      where: { and: [{ id: { equals: id } }, { deletedAt: { exists: true } }] },
      limit: 1,
      depth: 0,
      overrideAccess: false,
      user: ctx.user,
    })
    if (!found.docs.length) return { ok: false, message: 'Only deleted articles can be removed permanently.' }
    await ctx.payload.delete({ collection: 'news', id, trash: true, overrideAccess: false, user: ctx.user })
    return done('Deleted permanently.')
  } catch {
    return { ok: false, message: 'The article could not be deleted permanently.' }
  }
}

export async function setReporterStatus(id: number, status: 'active' | 'inactive'): Promise<ActionResult> {
  const ctx = await asSuperAdmin()
  if (!ctx) return denied
  if (!validId(id) || (status !== 'active' && status !== 'inactive')) return { ok: false, message: 'Unknown request.' }
  try {
    const target = await ctx.payload.findByID({ collection: 'users', id, depth: 0, overrideAccess: false, user: ctx.user })
    if (target.role !== 'reporter') return { ok: false, message: 'This screen manages reporter accounts only.' }
    await ctx.payload.update({
      collection: 'users',
      id,
      data: { accountStatus: status },
      overrideAccess: false,
      user: ctx.user,
    })
    return done(status === 'active' ? 'Reporter activated.' : 'Reporter deactivated — they can no longer sign in.')
  } catch {
    return { ok: false, message: 'The account could not be updated.' }
  }
}

/** "Sync Now": collect from every enabled source immediately (same safeguards as the schedule). */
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
