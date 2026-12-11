import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import { accountsWithSet, rebuildAccounts } from '@/lib/accounts/effectivePermissions'

/**
 * December 2026, after the Roles release:
 * - users.jio_ai_cloud_link: the person's own JioAICloud folder link (optional).
 * - users.role defaults to 'staff' (the account form works the role out; matches DEFAULT_ROLE).
 * - The ready-made "School Staff" and "Hospital Staff" Roles point at Places (schools and the
 *   health centre are Places on this site; there are no Facilities), only where the Role still has
 *   its single original row (Facilities, "Their records"). Everyone with those Roles is updated.
 */
const ROLES = ['School Staff', 'Hospital Staff']

async function moveRoles(args: MigrateUpArgs | MigrateDownArgs, from: string, to: string) {
  const { db, req } = args
  const result = await db.execute(sql`
    UPDATE "permission_presets_permissions" r
    SET "module" = ${to}
    FROM "permission_presets" p
    WHERE p."id" = r."_parent_id"
      AND p."name" IN (${sql.join(ROLES.map((n) => sql`${n}`), sql`, `)})
      AND p."role" = 'staff'
      AND r."module" = ${from}
      AND r."view_scope" = 'selected' AND r."modify_scope" = 'selected'
      AND (SELECT COUNT(*) FROM "permission_presets_permissions" x WHERE x."_parent_id" = p."id") = 1
    RETURNING p."id" AS id;
  `)
  const changed = (((result as unknown as { rows?: { id: number }[] }).rows) ?? []).map((r) => r.id)
  for (const id of changed) await rebuildAccounts(req, await accountsWithSet(req, id))
}

export async function up(args: MigrateUpArgs): Promise<void> {
  await args.db.execute(sql`
    ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'staff';
    ALTER TABLE "users" ADD COLUMN "jio_ai_cloud_link" varchar;`)
  await moveRoles(args, 'facilities', 'places')
}

export async function down(args: MigrateDownArgs): Promise<void> {
  await moveRoles(args, 'places', 'facilities')
  await args.db.execute(sql`
    ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'reporter';
    ALTER TABLE "users" DROP COLUMN "jio_ai_cloud_link";`)
}
