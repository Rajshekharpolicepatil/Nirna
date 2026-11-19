import type { ImportExportPluginConfig } from '@payloadcms/plugin-import-export/types'

import { writeAudit } from '@/lib/audit'

type ExportConfig = Exclude<ImportExportPluginConfig['collections'][number]['export'], boolean | undefined>

/**
 * CSV export settings for user lists (requirements §9.2): only the columns below — never
 * passwords, hashes, tokens, sessions or internal keys — downloaded immediately and not stored.
 */
export const EXPORT_COLUMNS = {
  users: ['id', 'name', 'email', 'role', 'accountStatus', 'coverageLocation', 'accessExpiresAt', 'lastLoginAt', 'createdAt'],
  residents: ['id', 'name', 'email', 'mobile', 'ward', 'preferredLanguage', 'accountStatus', 'lastLoginAt', 'createdAt'],
} as const

/** Keep only allowed columns that were chosen for this export (in the allowed order). */
export const pickColumns = (row: Record<string, unknown>, columns: readonly string[]) =>
  Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, row[c] ?? '']))

export const accountExport = (collection: keyof typeof EXPORT_COLUMNS): ExportConfig => ({
  format: 'csv',
  disableSave: true,
  disableJobsQueue: true,
  hooks: {
    before: ({ data }) => data.map((row) => pickColumns(row, EXPORT_COLUMNS[collection])),
    // Every export is recorded: who, which list, how many rows, which columns.
    after: async ({ data, req, batchNumber, totalBatches }) => {
      await writeAudit(req.payload, req, {
        action: 'users.exported',
        module: 'exports',
        targetCollection: collection,
        result: `${data.length} row(s)${totalBatches > 1 ? ` · batch ${batchNumber}/${totalBatches}` : ''}`,
        details: { columns: Object.keys(data[0] ?? {}) },
      })
    },
  },
})
