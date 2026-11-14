import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps, Where } from 'payload'

import { coverageLocations, isReporter, isSuperAdmin } from '@/access/roles'
import type { User } from '@/payload-types'

import { ReporterStatusButton } from './ReporterStatusButton'

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
const fmt = (iso?: string | null) =>
  iso
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
    : '—'

/** /admin/reporters — Super Admin only: list, search, add, edit, (de)activate reporters. */
export async function ReportersView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const user = req.user
  if (!user) redirect('/admin/login')
  if (!isSuperAdmin(user)) redirect(isReporter(user) ? '/admin/reporter' : '/admin')

  const sp = searchParams ?? {}
  const q = one(sp.q).trim().slice(0, 100)
  const status = one(sp.status)
  const and: Where[] = [{ role: { equals: 'reporter' } }]
  if (q) and.push({ or: [{ name: { like: q } }, { email: { like: q } }] })
  if (status === 'active' || status === 'inactive') and.push({ accountStatus: { equals: status } })

  const asUser = { overrideAccess: false, user } as const
  const payload = req.payload
  const reporters = await payload.find({ collection: 'users', where: { and }, limit: 100, sort: 'name', depth: 0, ...asUser })

  // One query for every listed reporter's articles (a few columns only), tallied here —
  // instead of four queries per reporter.
  const ids = (reporters.docs as User[]).map((r) => r.id)
  const articles = ids.length
    ? (
        await payload.find({
          collection: 'news',
          trash: true,
          where: { author: { in: ids } },
          pagination: false,
          depth: 0,
          select: { author: true, status: true, deletedAt: true, updatedAt: true },
          ...asUser,
        })
      ).docs
    : []
  const rows = (reporters.docs as User[]).map((r) => {
    const mine = articles.filter((a) => (typeof a.author === 'object' ? a.author?.id : a.author) === r.id)
    const live = mine.filter((a) => !a.deletedAt)
    return {
      r,
      published: live.filter((a) => a.status === 'published').length,
      drafts: live.filter((a) => a.status === 'draft').length,
      deleted: mine.filter((a) => a.deletedAt).length,
      lastActivity: mine.reduce<string | undefined>((m, a) => (a.updatedAt && (!m || a.updatedAt > m) ? a.updatedAt : m), undefined),
    }
  })

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <div className="nrd nnm">
          <header className="nrd-hero">
            <div>
              <p className="nrd-hero__eyebrow">Reporter Management</p>
              <h1 className="nrd-hero__title">Reporters</h1>
              <p className="nrd-hero__text">Add reporters, set their coverage area, and activate or deactivate accounts.</p>
            </div>
            <div className="nnm-hero-actions">
              <Link className="nrd-btn nrd-btn--primary" href="/admin/collections/users/create">
                + Add reporter
              </Link>
              <Link className="nrd-btn nrd-btn--light" href="/admin/news">
                News Management
              </Link>
            </div>
          </header>

          <form className="nnm-filters" method="get" action="/admin/reporters">
            <label>
              <span>Search</span>
              <input type="search" name="q" defaultValue={q} placeholder="Name or email" />
            </label>
            <label>
              <span>Status</span>
              <select name="status" defaultValue={status}>
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <button type="submit" className="nrd-btn nrd-btn--primary">
              Apply
            </button>
          </form>
          <p className="nnm-note">
            When adding a reporter, choose the role “Reporter” and their coverage area in the form.
          </p>

          {rows.length === 0 ? (
            <p className="nrd-empty">No reporters{q || status ? ' match these filters' : ' yet'}.</p>
          ) : (
            <div className="nnm-table-wrap">
              <table className="nnm-table">
                <thead>
                  <tr>
                    <th scope="col">Reporter</th>
                    <th scope="col">Coverage</th>
                    <th scope="col">Status</th>
                    <th scope="col">Published</th>
                    <th scope="col">Drafts</th>
                    <th scope="col">Deleted</th>
                    <th scope="col">Last activity</th>
                    <th scope="col">
                      <span className="nnm-sr">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ r, published, drafts, deleted, lastActivity }) => (
                    <tr key={r.id}>
                      <th scope="row" className="nnm-title">
                        {r.name}
                        <span className="nnm-sub">{r.email}</span>
                      </th>
                      <td>{coverageLocations.find((c) => c.value === r.coverageLocation)?.label ?? '—'}</td>
                      <td>
                        <span className={`nrd-badge nrd-badge--${r.accountStatus === 'active' ? 'published' : 'deleted'}`}>
                          {r.accountStatus === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>{published}</td>
                      <td>{drafts}</td>
                      <td>{deleted}</td>
                      <td>{fmt(lastActivity)}</td>
                      <td>
                        <div className="nnm-actions">
                          <Link className="nrd-btn nrd-btn--ghost nrd-btn--sm" href={`/admin/collections/users/${r.id}`}>
                            Edit
                          </Link>
                          <Link className="nrd-btn nrd-btn--ghost nrd-btn--sm" href={`/admin/news?tab=all&author=${r.id}`}>
                            Articles
                          </Link>
                          <Link
                            className="nrd-btn nrd-btn--ghost nrd-btn--sm"
                            href={`/admin/collections/audit-log?where[actor][equals]=${r.id}`}
                          >
                            Activity
                          </Link>
                          <ReporterStatusButton id={r.id} name={r.name} active={r.accountStatus === 'active'} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}
