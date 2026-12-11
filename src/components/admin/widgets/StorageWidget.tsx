import { sql } from '@payloadcms/db-postgres'
import type { WidgetServerProps } from 'payload'

import { isSuperAdmin } from '@/access/roles'

/**
 * Native dashboard widget (Super Admin): how full the site's own storage is.
 * - Photos & files: the sizes Payload recorded for every upload (Media, with its resized copies, and
 *   private Documents), against the Vercel Blob allowance.
 * - Database: the Postgres database size, against the Neon plan's limit.
 * Two quick SQL sums; nothing is fetched from Vercel or Neon. The allowances follow the current
 * free plans and can be changed with STORAGE_FILES_LIMIT_MB / STORAGE_DATABASE_LIMIT_MB.
 * JioAICloud cannot be shown: it offers websites no way to read how full it is.
 */
const MB = 1024 * 1024
const limitMb = (value: string | undefined, fallback: number) => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

const size = (bytes: number) =>
  bytes >= 1024 * MB ? `${(bytes / (1024 * MB)).toFixed(2)} GB` : bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`

function Bar({ label, used, limit, note }: { label: string; used: number; limit: number; note: string }) {
  const percent = Math.min(100, Math.round((used / limit) * 1000) / 10)
  const warn = percent >= 80
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--base)', flexWrap: 'wrap' }}>
        <strong>{label}</strong>
        <span>
          {size(used)} of {size(limit)} ({percent}%)
        </span>
      </div>
      <meter
        aria-label={`${label}: ${percent}% used`}
        high={80}
        low={60}
        max={100}
        min={0}
        optimum={0}
        style={{ width: '100%', height: '14px' }}
        value={percent}
      />
      <span style={{ color: warn ? 'var(--theme-error-500)' : 'var(--theme-elevation-600)', fontSize: '13px' }}>
        {warn ? 'Almost full: delete unused files or move to a bigger plan. ' : ''}
        {note}
      </span>
    </div>
  )
}

type Row = Record<string, unknown>
const first = (result: unknown): Row => ((result as { rows?: Row[] })?.rows ?? [])[0] ?? {}

export async function StorageWidget({ req }: WidgetServerProps) {
  const { payload, user } = req
  if (!isSuperAdmin(user)) return <p>Only the Super Admin sees storage.</p>
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle
  let files = 0
  let database = 0
  try {
    const [media, documents, dbSize] = await Promise.all([
      db.execute(sql`
        SELECT COALESCE(SUM(COALESCE("filesize", 0) + COALESCE("sizes_thumbnail_filesize", 0)
          + COALESCE("sizes_card_filesize", 0) + COALESCE("sizes_hero_filesize", 0)), 0)::bigint AS bytes
        FROM "media"`),
      db.execute(sql`SELECT COALESCE(SUM(COALESCE("filesize", 0)), 0)::bigint AS bytes FROM "documents"`),
      db.execute(sql`SELECT pg_database_size(current_database())::bigint AS bytes`),
    ])
    files = Number(first(media).bytes ?? 0) + Number(first(documents).bytes ?? 0)
    database = Number(first(dbSize).bytes ?? 0)
  } catch (err) {
    payload.logger.error({ err }, 'Storage widget could not read sizes')
    return <p>Storage sizes could not be read just now.</p>
  }
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'calc(var(--base) * 1.25)', width: '100%' }}>
      <h2 style={{ margin: 0 }}>Storage</h2>
      <Bar
        label="Photos & files"
        limit={limitMb(process.env.STORAGE_FILES_LIMIT_MB, 1024) * MB}
        note="Uploaded photos (with their resized copies) and documents, in Vercel Blob."
        used={files}
      />
      <Bar
        label="Database"
        limit={limitMb(process.env.STORAGE_DATABASE_LIMIT_MB, 1024) * MB}
        note="All website content and accounts, in the Neon database."
        used={database}
      />
      <span style={{ color: 'var(--theme-elevation-600)', fontSize: '13px' }}>
        JioAICloud storage is not shown: JioAICloud gives websites no way to read it. Check it in the JioAICloud app.
      </span>
    </section>
  )
}
