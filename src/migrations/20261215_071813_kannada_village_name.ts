import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Data only: the village's Kannada name is ನಿರ್ಣಾ, not ನಿರ್ಣ (owner, 2026-12-15).
 *
 * Rewrites ನಿರ್ಣ → ನಿರ್ಣಾ in every text / JSON column of the public schema — published rows AND
 * saved versions, so restoring an older version cannot bring the old spelling back. Case endings
 * follow: ನಿರ್ಣದ → ನಿರ್ಣಾದ, ನಿರ್ಣದಲ್ಲಿ → ನಿರ್ಣಾದಲ್ಲಿ, ನಿರ್ಣವನ್ನು → ನಿರ್ಣಾವನ್ನು.
 *
 * Not touched: ordinary words that only start the same way — ನಿರ್ಣಯ / ನಿರ್ಣಯಗಳು ("resolution"),
 * ನಿರ್ಣಾಯಕ, ನಿರ್ಣಿತ … (ನಿರ್ಣ followed by a vowel sign, virama or ಯ) — and words that merely
 * contain it after another Kannada letter. The audit log is history and stays as recorded.
 */
const PATTERN = '(^|[^ಀ-೿])ನಿರ್ಣ(?![ಾ-್ೕೖಯ])'
const REPLACEMENT = '\\1ನಿರ್ಣಾ'
const SKIP_TABLES = new Set(['audit_log', 'payload_migrations'])

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  const columns = await db.execute(sql`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND data_type IN ('character varying', 'text', 'jsonb', 'json')
    ORDER BY table_name, column_name`)

  let changedRows = 0
  for (const row of columns.rows as { table_name: string; column_name: string; data_type: string }[]) {
    if (SKIP_TABLES.has(row.table_name)) continue
    const table = sql.identifier(row.table_name)
    const column = sql.identifier(row.column_name)
    const asText = row.data_type.startsWith('json') ? sql`${column}::text` : sql`${column}`
    const replaced = sql`regexp_replace(${asText}, ${PATTERN}, ${REPLACEMENT}, 'g')`
    const newValue =
      row.data_type === 'jsonb'
        ? sql`(${replaced})::jsonb`
        : row.data_type === 'json'
          ? sql`(${replaced})::json`
          : replaced
    const result = await db.execute(sql`
      UPDATE ${table} SET ${column} = ${newValue}
      WHERE ${asText} ~ ${PATTERN}`)
    const count = Number((result as { rowCount?: number }).rowCount ?? 0)
    if (count) {
      changedRows += count
      payload.logger.info(`ನಿರ್ಣಾ: ${row.table_name}.${row.column_name} — ${count} row(s)`)
    }
  }
  payload.logger.info(`ನಿರ್ಣಾ: ${changedRows} row(s) corrected in total`)
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  // Deliberately not reversed: the old spelling was wrong, and a blind ನಿರ್ಣಾ → ನಿರ್ಣ would also
  // change text that was already correct before this migration. Restore from the Neon backup
  // branch taken before the release if the old content is ever needed.
  payload.logger.info('kannada_village_name: nothing to undo (spelling correction is kept)')
}
