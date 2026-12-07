/**
 * `pnpm content:user-management` — run once after the User Management milestone migration, on the
 * database the app is connected to. Safe to run again.
 *
 * - Adds the Content Management saved views (Pending review, Drafts, Changes requested, Published,
 *   In the Trash) if that list has none yet. (A migration cannot do this: Postgres does not allow a
 *   new list value to be used in the same transaction that adds it.)
 * - Marks the newest saved version of each news article as its current one where the previous code
 *   (no drafts) saved it last.
 * - Refreshes the Content Management index from the content itself (the migration already filled
 *   it; this only rewrites index rows, never content).
 *
 * It is also the repair after a code rollback and redeploy.
 *
 * `CONTENT_DRY_RUN=1` reports what would happen without writing anything.
 */
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

import { AUTHORED_NEWS, CONTENT_COLLECTIONS } from '@/lib/content/registry'
import { CONTENT_VIEWS, ensureContentViews } from '@/lib/content/views'
import { rebuildContentIndex } from '@/lib/content/workflow'

const payload = await getPayload({ config })
const dryRun = process.env.CONTENT_DRY_RUN === '1'
console.log(dryRun ? 'DRY RUN — nothing will be written.' : 'WRITING CHANGES.')

const views = await payload.count({ collection: 'payload-query-presets', where: { relatedCollection: { equals: 'content-index' } }, overrideAccess: true })
if (views.totalDocs) console.log(`• Content Management views already exist (${views.totalDocs}) — skipped`)
else if (dryRun) console.log(`Would add ${CONTENT_VIEWS.length} Content Management views: ${CONTENT_VIEWS.map((v) => v.title).join(', ')}`)
else console.log(`✓ Added ${await ensureContentViews(payload)} Content Management views`)

// News (Stage U3): the previous code (no drafts) saves a new version without marking it latest and
// leaves `news._status` alone, so after a redeploy the "current" version is a stale older one. Code
// that uses drafts always marks the newest version latest, so this only touches articles saved by
// the previous code.
const staleResult = (await payload.db.drizzle.execute(
  sql`SELECT parent_id, id FROM (
        SELECT DISTINCT ON (parent_id) parent_id, id, latest FROM _news_v
        ORDER BY parent_id, updated_at DESC, id DESC
      ) newest WHERE latest IS NOT TRUE`,
)) as unknown as { rows: { parent_id: number; id: number }[] }
const staleParents = staleResult.rows.map((r) => Number(r.parent_id))
const newestIds = staleResult.rows.map((r) => Number(r.id))
if (!staleParents.length) console.log("• Every news article's newest version is its current one — skipped")
else if (dryRun) console.log(`Would mark the newest version current for ${staleParents.length} news articles (saved by the previous code): ${staleParents.join(', ')}`)
else {
  // Numbers read from the database above, so safe to inline.
  const parents = sql.raw(staleParents.join(', '))
  const newest = sql.raw(newestIds.join(', '))
  // One statement string, so one transaction.
  await payload.db.drizzle.execute(sql`
    UPDATE _news_v v SET version__status = (CASE WHEN v.version_status::text = 'published' THEN 'published' ELSE 'draft' END)::"enum__news_v_version_status"
      WHERE v.parent_id IN (${parents}) AND v.latest IS NOT TRUE
        AND v.updated_at > COALESCE((SELECT max(l.updated_at) FROM _news_v l WHERE l.parent_id = v.parent_id AND l.latest), '-infinity');
    UPDATE _news_v SET latest = false WHERE parent_id IN (${parents});
    UPDATE _news_v SET latest = true WHERE id IN (${newest});
    UPDATE news SET _status = (CASE WHEN status::text = 'published' THEN 'published' ELSE 'draft' END)::"enum_news_status" WHERE id IN (${parents});
  `)
  console.log(`✓ Marked the newest version current for ${staleParents.length} news articles (saved by the previous code)`)
}

// News (Stage U3): an article without any saved version would be missing from the admin's lists
// (with drafts, they read the latest version). Save it once, unchanged, to create that version.
const withoutVersion = (await payload.db.drizzle.execute(
  sql`SELECT n.id FROM news n WHERE NOT EXISTS (SELECT 1 FROM _news_v v WHERE v.parent_id = n.id AND v.latest)`,
)) as unknown as { rows: { id: number }[] }
const missing = withoutVersion.rows.map((r) => r.id)
if (!missing.length) console.log('• Every news article has a current version — skipped')
else if (dryRun) console.log(`Would save ${missing.length} news articles once to create their current version: ${missing.join(', ')}`)
else {
  for (const id of missing) {
    // Unchanged, as the system, without audit entries or notices.
    await payload.update({ collection: 'news', id, data: {}, overrideAccess: true, trash: true, context: { skipAudit: true } })
  }
  console.log(`✓ Created the current version of ${missing.length} news articles`)
}

if (dryRun) {
  for (const entry of CONTENT_COLLECTIONS) {
    const { slug } = entry
    // News: only authored articles are indexed (imports are not).
    const where = 'authoredOnly' in entry && entry.authoredOnly ? { newsOrigin: { in: [...AUTHORED_NEWS] } } : undefined
    const { totalDocs } = await payload.count({ collection: slug, where, overrideAccess: true })
    console.log(`Would index ${totalDocs} ${slug}`)
  }
} else {
  const count = await rebuildContentIndex({ payload } as never)
  console.log(`✓ Content Management index refreshed (${count} records)`)
}
process.exit(0)
