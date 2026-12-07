import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import { DEFAULT_PRESETS } from '@/lib/accounts/presets'
import { rebuildContentIndex } from '@/lib/content/workflow'

/**
 * Data steps of the User Management milestone migration (kept here so the generated migration can
 * be regenerated at each stage without losing them).
 *
 * up: every existing permission row keeps EXACTLY the access it had — its single scope is copied to
 *     both "Records they can see" and "Records they can change". The old `scope` column stays (kept
 *     in step by the new code) so the previous version of the site still runs on this database.
 *     Then the owner-approved presets are created (skipped if one with that name exists) and every
 *     existing record gets its Content Management row. (The saved views need
 *     `pnpm content:user-management` after the migration — see that script.)
 * down: nothing to copy back — the old `scope` column was never removed.
 */
export async function userManagementDataUp({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE "users_permissions"
    SET "view_scope" = COALESCE("scope"::text, 'all')::"enum_users_permissions_view_scope",
        "modify_scope" = COALESCE("scope"::text, 'all')::"enum_users_permissions_modify_scope";
  `)
  // News (Stage U3): Payload's drafts flag follows each article's editorial status (only "published"
  // is live). Each article's NEWEST saved version becomes its "latest" (with drafts, Payload's lists
  // and the editor read that one). Every News save has always written a version and nothing writes
  // News rows directly, so the newest version is the live article itself. (An article without any
  // version gets one from `pnpm content:user-management`.)
  await db.execute(sql`
    UPDATE "news"
    SET "_status" = (CASE WHEN "status"::text = 'published' THEN 'published' ELSE 'draft' END)::"enum_news_status";
    UPDATE "_news_v"
    SET "version__status" = (CASE WHEN "version_status"::text = 'published' THEN 'published' ELSE 'draft' END)::"enum__news_v_version_status",
        "latest" = false;
    UPDATE "_news_v" AS v SET "latest" = true
    FROM (SELECT DISTINCT ON ("parent_id") "id" FROM "_news_v" ORDER BY "parent_id", "updated_at" DESC, "id" DESC) AS newest
    WHERE v."id" = newest."id";
  `)
  for (const preset of DEFAULT_PRESETS) {
    const existing = await payload.count({ collection: 'permission-presets', where: { name: { equals: preset.name } }, req })
    if (existing.totalDocs) continue
    await payload.create({ collection: 'permission-presets', data: preset as never, req })
  }
  // One Content Management row per existing piece of content (only the index is written; no
  // content changes).
  const indexed = await rebuildContentIndex({ ...req, payload } as never)
  payload.logger.info(`Content Management: ${indexed} records indexed`)
}
