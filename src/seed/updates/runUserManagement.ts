/**
 * `pnpm content:user-management` — run once after the User Management milestone migration, on the
 * database the app is connected to. Safe to run again.
 *
 * - Adds the Content Management saved views (Pending review, Drafts, Changes requested, Published,
 *   In the Trash) if that list has none yet. (A migration cannot do this: Postgres does not allow a
 *   new list value to be used in the same transaction that adds it.)
 * - Refreshes the Content Management index from the content itself (the migration already filled
 *   it; this only rewrites index rows, never content).
 *
 * `CONTENT_DRY_RUN=1` reports what would happen without writing anything.
 */
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

import { CONTENT_COLLECTIONS } from '@/lib/content/registry'
import { CONTENT_VIEWS, ensureContentViews } from '@/lib/content/views'
import { rebuildContentIndex } from '@/lib/content/workflow'

const payload = await getPayload({ config })
const dryRun = process.env.CONTENT_DRY_RUN === '1'
console.log(dryRun ? 'DRY RUN — nothing will be written.' : 'WRITING CHANGES.')

const views = await payload.count({ collection: 'payload-query-presets', where: { relatedCollection: { equals: 'content-index' } }, overrideAccess: true })
if (views.totalDocs) console.log(`• Content Management views already exist (${views.totalDocs}) — skipped`)
else if (dryRun) console.log(`Would add ${CONTENT_VIEWS.length} Content Management views: ${CONTENT_VIEWS.map((v) => v.title).join(', ')}`)
else console.log(`✓ Added ${await ensureContentViews(payload)} Content Management views`)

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
  for (const { slug } of CONTENT_COLLECTIONS) {
    const { totalDocs } = await payload.count({ collection: slug, overrideAccess: true })
    console.log(`Would index ${totalDocs} ${slug}`)
  }
} else {
  const count = await rebuildContentIndex({ payload } as never)
  console.log(`✓ Content Management index refreshed (${count} records)`)
}
process.exit(0)
