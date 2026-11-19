import { Card } from '@payloadcms/ui'

/**
 * Widget content built from Payload's OWN pieces: a heading and a grid of Payload `Card`s — the
 * same component the built-in collections widget uses — so widgets look like the rest of the
 * admin (light and dark theme) without any custom stylesheet.
 */
export type Stat = { label: string; count?: number; href: string }

export function StatCards({ heading, stats, note }: { heading: string; stats: Stat[]; note?: string }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--base)', width: '100%' }}>
      <h2 style={{ margin: 0 }}>{heading}</h2>
      {note && <p style={{ margin: 0, color: 'var(--theme-elevation-600)' }}>{note}</p>}
      <ul
        style={{
          display: 'grid',
          gap: '12px',
          gridTemplateColumns: 'repeat(auto-fill, minmax(12rem, 1fr))',
          listStyle: 'none',
          margin: 0,
          padding: 0,
        }}
      >
        {stats.map((s) => (
          <li key={s.label}>
            <Card title={s.count === undefined ? s.label : `${s.count} · ${s.label}`} href={s.href} titleAs="h3" />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A link into Payload's native list view with filters, e.g. listHref('news', [{ status: { equals: 'draft' } }]). */
export function listHref(collection: string, conditions: Record<string, Record<string, unknown>>[] = [], { trash = false } = {}) {
  const params = new URLSearchParams()
  conditions.forEach((condition, i) => {
    for (const [field, ops] of Object.entries(condition)) {
      for (const [op, value] of Object.entries(ops)) {
        const values = Array.isArray(value) ? value : [value]
        values.forEach((v, j) =>
          params.append(`where[and][${i}][${field}][${op}]${Array.isArray(value) ? `[${j}]` : ''}`, String(v)),
        )
      }
    }
  })
  const query = params.toString()
  return `/admin/collections/${collection}${trash ? '/trash' : ''}${query ? `?${query}` : ''}`
}
