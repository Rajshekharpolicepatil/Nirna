import type { ImportExportPluginConfig } from '@payloadcms/plugin-import-export/types'
import type { CollectionConfig, Endpoint } from 'payload'

import { isSuperAdmin } from '@/access/roles'
import { writeAudit } from '@/lib/audit'

type ExportConfig = Exclude<ImportExportPluginConfig['collections'][number]['export'], boolean | undefined>

/**
 * CSV export settings for user lists (requirements §9.2): only the columns below — never
 * passwords, hashes, tokens, sessions or internal keys — downloaded immediately and not stored.
 */
export const EXPORT_COLUMNS = {
  users: ['id', 'name', 'lastName', 'email', 'role', 'accountStatus', 'coverageLocation', 'accessExpiresAt', 'lastLoginAt', 'createdAt'],
  residents: ['id', 'name', 'lastName', 'email', 'mobile', 'ward', 'preferredLanguage', 'accountStatus', 'lastLoginAt', 'createdAt'],
} as const

/**
 * A spreadsheet runs a cell that starts with = + - @ (or a tab or carriage return) as a formula — a
 * resident could otherwise put `=HYPERLINK(...)` in their name and have it run on the Super Admin's
 * computer. Such text gets a leading apostrophe, which spreadsheets show as plain text.
 */
export const neutraliseCell = (value: unknown) =>
  typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value

/** Keep only allowed columns that were chosen for this export (in the allowed order), as plain text. */
export const pickColumns = (row: Record<string, unknown>, columns: readonly string[]) =>
  Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, neutraliseCell(row[c] ?? '')]))

export const accountExport = (collection: keyof typeof EXPORT_COLUMNS): ExportConfig => ({
  format: 'csv',
  disableSave: true,
  disableJobsQueue: true,
  hooks: {
    before: ({ data }) => data.map((row) => pickColumns(row, EXPORT_COLUMNS[collection])),
    // Every export is recorded: who, which list, how many rows, which columns. Only the Super Admin
    // reaches this (superAdminEndpoints below), so the entry always describes a real export (K7).
    after: async ({ data, req, batchNumber, totalBatches }) => {
      if (!isSuperAdmin(req.user)) return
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

export const EXPORT_REFUSED_MESSAGE = 'Only the Super Admin can export account lists.'

/**
 * Phase 1 (K10): the export plugin's endpoints answer any signed-in account unless wrapped. Every
 * one of them now checks for an active Super Admin first (403 otherwise, nothing exported or logged).
 */
export const superAdminEndpoints = (endpoints: CollectionConfig['endpoints']): CollectionConfig['endpoints'] =>
  endpoints
    ? endpoints.map(
        (endpoint): Endpoint => ({
          ...endpoint,
          handler: async (req) =>
            isSuperAdmin(req.user)
              ? endpoint.handler(req)
              : Response.json({ errors: [{ message: EXPORT_REFUSED_MESSAGE }] }, { status: 403 }),
        }),
      )
    : endpoints
