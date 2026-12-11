import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Roles and "Their records" (December 2026). No table changes: "Their records" (users.workRecords)
 * uses the existing users_rels columns. Data only:
 *
 * 1. Every News Reporter account gets the built-in "News Reporter" Role, so the account form (which
 *    now works the account type out from the Roles chosen) keeps it a reporter.
 * 2. Records picked on single permission rows ("Selected records") are copied into the account's
 *    "Their records" list (the rows keep their own copy).
 * 3. The School Staff / Hospital Staff descriptions point to "Their records", only where they still
 *    have the original text.
 */

const OLD_SCHOOL = 'Looks after their own school page. Pick the school under Facilities → Selected records.'
const NEW_SCHOOL = 'Looks after their own school page. Pick the school under “Their records” on the account.'
const OLD_HOSPITAL = 'Looks after their own hospital or clinic page. Pick it under Facilities → Selected records.'
const NEW_HOSPITAL = 'Looks after their own hospital or clinic page. Pick it under “Their records” on the account.'

const RECORD_COLUMNS = [
  'news_id',
  'events_id',
  'places_id',
  'facilities_id',
  'map_locations_id',
  'resident_submissions_id',
  'development_projects_id',
  'meetings_id',
  'announcements_id',
] as const

export async function up({ db }: MigrateUpArgs): Promise<void> {
  // 1. Reporters → the built-in News Reporter Role (the first one, if several), unless they have it.
  await db.execute(sql`
    INSERT INTO "users_rels" ("order", "parent_id", "path", "permission_presets_id")
    SELECT
      COALESCE((SELECT MAX(r."order") FROM "users_rels" r WHERE r."parent_id" = u."id" AND r."path" = 'permissionSets'), 0) + 1,
      u."id",
      'permissionSets',
      (SELECT p."id" FROM "permission_presets" p WHERE p."role" = 'reporter' ORDER BY p."id" LIMIT 1)
    FROM "users" u
    WHERE u."role" = 'reporter'
      AND EXISTS (SELECT 1 FROM "permission_presets" p WHERE p."role" = 'reporter')
      AND NOT EXISTS (
        SELECT 1 FROM "users_rels" r JOIN "permission_presets" p ON p."id" = r."permission_presets_id"
        WHERE r."parent_id" = u."id" AND r."path" = 'permissionSets' AND p."role" = 'reporter'
      );
  `)

  // 2. Row-level picks → "Their records" (one copy per record).
  for (const column of RECORD_COLUMNS) {
    const col = sql.identifier(column)
    await db.execute(sql`
      INSERT INTO "users_rels" ("order", "parent_id", "path", ${col})
      SELECT DISTINCT ON (r."parent_id", r.${col}) 1000 + r."id", r."parent_id", 'workRecords', r.${col}
      FROM "users_rels" r
      WHERE r."path" LIKE 'permissions.%.selectedRecords'
        AND r.${col} IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM "users_rels" w WHERE w."parent_id" = r."parent_id" AND w."path" = 'workRecords' AND w.${col} = r.${col}
        )
      ORDER BY r."parent_id", r.${col}, r."id";
    `)
  }

  // 3. Descriptions of the two ready-made Roles that pointed to the old per-row picker.
  await db.execute(sql`UPDATE "permission_presets" SET "description" = ${NEW_SCHOOL} WHERE "description" = ${OLD_SCHOOL};`)
  await db.execute(sql`UPDATE "permission_presets" SET "description" = ${NEW_HOSPITAL} WHERE "description" = ${OLD_HOSPITAL};`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE "permission_presets" SET "description" = ${OLD_SCHOOL} WHERE "description" = ${NEW_SCHOOL};`)
  await db.execute(sql`UPDATE "permission_presets" SET "description" = ${OLD_HOSPITAL} WHERE "description" = ${NEW_HOSPITAL};`)
  // The row-level picks were kept, so "Their records" can simply go.
  await db.execute(sql`DELETE FROM "users_rels" WHERE "path" = 'workRecords';`)
  // The previous code ignores Roles on reporter accounts; remove the link it did not have.
  await db.execute(sql`
    DELETE FROM "users_rels" r USING "permission_presets" p, "users" u
    WHERE p."id" = r."permission_presets_id" AND u."id" = r."parent_id"
      AND r."path" = 'permissionSets' AND p."role" = 'reporter' AND u."role" = 'reporter';
  `)
}
