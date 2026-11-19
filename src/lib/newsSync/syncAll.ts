import type { Payload } from 'payload'

import { notifyOffice, syncProblemNotice } from '@/email/officeNotices'
import type { NewsSource } from '@/payload-types'

import { audit, runSource, type RunOptions, type SourceRunSummary } from './runSource'

export const RUN_LOCK = 'news-sync'
/** A run that has not finished after this long is treated as crashed; the next run may start. */
export const LOCK_MINUTES = 10

export type SyncAllResult =
  | { status: 'skipped'; reason: string; logId?: number }
  | {
      status: 'success' | 'partial' | 'failed'
      logId: number
      sources: SourceRunSummary[]
      totals: { fetched: number; imported: number; duplicates: number; published: number; heldForReview: number; excluded: number }
    }

const SYSTEM = { overrideAccess: true, context: { disableRevalidate: true, skipAudit: true } } as const

const isUniqueViolation = (err: unknown) =>
  /unique|duplicate|runLock/i.test(
    String((err as { message?: string })?.message) + JSON.stringify((err as { data?: unknown })?.data ?? ''),
  )

/**
 * Sync every ENABLED source, one after another (gentle on rate limits). Used by the schedule
 * and by the Super Admin's "Sync Now".
 *
 * Safety: a database-backed lock stops two runs overlapping (the second records "skipped");
 * a crashed run's lock expires after LOCK_MINUTES; a scheduled run delivered twice (same
 * execution ID) is handled once; duplicate detection makes any repeat harmless anyway.
 */
export async function syncAllSources(
  payload: Payload,
  opts: RunOptions & { executionId?: string } = {},
): Promise<SyncAllResult> {
  const now = opts.now ?? new Date()
  const trigger = opts.trigger ?? 'manual'

  if (opts.executionId) {
    const seen = await payload.find({
      collection: 'news-sync-logs',
      where: { executionId: { equals: opts.executionId } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (seen.docs.length) return { status: 'skipped', reason: 'This scheduled run was already handled' }
  }

  const lockData = {
    summary: 'All sources — running',
    trigger,
    status: 'running' as const,
    startedAt: now.toISOString(),
    runLock: RUN_LOCK,
    lockExpiresAt: new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString(),
    executionId: opts.executionId,
  }

  let runLog: { id: number } | null = null
  for (let attempt = 0; attempt < 2 && !runLog; attempt++) {
    try {
      runLog = await payload.create({ collection: 'news-sync-logs', data: lockData, ...SYSTEM })
    } catch (err) {
      if (!isUniqueViolation(err)) throw err
      const holder = (
        await payload.find({ collection: 'news-sync-logs', where: { runLock: { equals: RUN_LOCK } }, limit: 1, depth: 0, overrideAccess: true })
      ).docs[0]
      if (holder && holder.lockExpiresAt && new Date(holder.lockExpiresAt) < now && attempt === 0) {
        // The previous run crashed: release its lock and try once more.
        await payload.update({
          collection: 'news-sync-logs',
          id: holder.id,
          data: { runLock: null, status: 'failed', finishedAt: now.toISOString(), errors: 'Did not finish (lock expired); released by the next run.' },
          ...SYSTEM,
        })
        continue
      }
      const skipped = await payload.create({
        collection: 'news-sync-logs',
        data: {
          summary: 'All sources — skipped (another sync was running)',
          trigger,
          status: 'skipped',
          startedAt: now.toISOString(),
          finishedAt: now.toISOString(),
          executionId: opts.executionId,
        },
        ...SYSTEM,
      })
      return { status: 'skipped', reason: 'Another sync is already running', logId: skipped.id }
    }
  }
  if (!runLog) return { status: 'skipped', reason: 'Could not start the sync' }

  // From here on the lock MUST be released, whatever happens (else Sync Now is refused until
  // the lock expires).
  const lockId = runLog.id
  let released = false
  try {
    await audit(payload, { action: 'sync.started', result: `${trigger}${opts.executionId ? ` (${opts.executionId})` : ''}` })

    const sources: SourceRunSummary[] = []
    const errors: string[] = []
    try {
      const enabled = await payload.find({
        collection: 'news-sources',
        where: { enabled: { equals: true } },
        limit: 50,
        depth: 0,
        sort: 'name',
        overrideAccess: true,
      })
      for (const source of enabled.docs as NewsSource[]) {
        try {
          sources.push(await runSource(payload, source, { ...opts, trigger }))
        } catch (err) {
          errors.push(`${source.name}: ${(err as Error).message}`)
        }
      }
    } catch (err) {
      errors.push((err as Error).message)
    }

    const totals = {
      fetched: sources.reduce((n, s) => n + s.fetched, 0),
      imported: sources.reduce((n, s) => n + s.imported, 0),
      duplicates: sources.reduce((n, s) => n + s.duplicates, 0),
      published: sources.reduce((n, s) => n + s.published, 0),
      heldForReview: sources.reduce((n, s) => n + s.heldForReview, 0),
      excluded: sources.reduce((n, s) => n + s.excluded, 0),
    }
    const allErrors = [...errors, ...sources.flatMap((s) => s.errors)]
    const status: 'success' | 'partial' | 'failed' =
      sources.length === 0 && errors.length
        ? 'failed'
        : allErrors.length === 0
          ? 'success'
          : sources.some((s) => s.status !== 'failed')
            ? 'partial'
            : 'failed'

    await payload.update({
      collection: 'news-sync-logs',
      id: lockId,
      data: {
        summary: `All sources — ${status}: ${sources.length} source(s), ${totals.imported} new, ${totals.heldForReview} for review${
          sources.length === 0 && !errors.length ? ' (no sources are enabled)' : ''
        }`,
        status,
        finishedAt: new Date().toISOString(),
        ...totals,
        errors: allErrors.join('\n') || null,
        runLock: null,
      },
      ...SYSTEM,
    })
    await audit(payload, {
      action: 'sync.completed',
      result: `${status}: ${totals.imported} new, ${totals.published} published, ${totals.heldForReview} for review, ${totals.duplicates} duplicates`,
    })
    released = true

    // The daily (scheduled) run had problems: the office hears by email. ("Sync now" shows its
    // result on screen to whoever pressed it.)
    if (trigger === 'schedule' && status !== 'success') {
      await notifyOffice(
        payload,
        syncProblemNotice({
          logId: lockId,
          status,
          sources: sources.map((s) => ({ sourceName: s.sourceName, status: s.status })),
          otherErrors: errors.length,
        }),
      )
    }

    if (totals.published > 0) {
      try {
        const { revalidatePath } = await import('next/cache')
        revalidatePath('/', 'layout')
      } catch {
        // Outside a Next.js request (tests, scripts): nothing to refresh.
      }
    }
    return { status, logId: lockId, sources, totals }
  } finally {
    if (!released) {
      await payload
        .update({
          collection: 'news-sync-logs',
          id: lockId,
          data: { runLock: null, status: 'failed', finishedAt: new Date().toISOString(), errors: 'The sync stopped unexpectedly.' },
          ...SYSTEM,
        })
        .catch(() => undefined)
    }
  }
}
