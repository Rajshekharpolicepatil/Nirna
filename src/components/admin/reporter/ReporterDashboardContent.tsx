import Link from 'next/link'
import type { Payload, TypedUser } from 'payload'

import { coverageLocations } from '@/access/roles'
import { newsCategories, newsLocations } from '@/collections/news/options'

import { getReporterArticles } from './data'
import { ReporterArticles } from './ReporterArticles'

const labels = {
  category: Object.fromEntries(newsCategories.map((c) => [c.value, c.label])),
  location: Object.fromEntries(newsLocations.map((l) => [l.value, l.label])),
}

/** Reporter Dashboard body (used by /admin/reporter and on the admin home for reporters). */
export async function ReporterDashboardContent({
  payload,
  user,
  locale,
}: {
  payload: Payload
  user: TypedUser
  locale: string
}) {
  const { articles, deleted } = await getReporterArticles(payload, user, locale, labels)
  const count = (status: string) => articles.filter((a) => a.status === status).length
  const coverage = coverageLocations.find((c) => c.value === (user as { coverageLocation?: string }).coverageLocation)

  return (
    <div className="nrd">
      <header className="nrd-hero">
        <div>
          <p className="nrd-hero__eyebrow">Reporter Dashboard</p>
          <h1 className="nrd-hero__title">Welcome, {(user as { name?: string }).name ?? 'reporter'}</h1>
          <p className="nrd-hero__text">
            Write, publish and manage your NIRNA news.{coverage ? ` Your area: ${coverage.label}.` : ''}
          </p>
        </div>
        <Link className="nrd-btn nrd-btn--primary" href="/admin/collections/news/create">
          + Create New Article
        </Link>
      </header>

      <dl className="nrd-stats">
        <div className="nrd-stat">
          <dt>Published</dt>
          <dd>{count('published')}</dd>
        </div>
        <div className="nrd-stat">
          <dt>Drafts</dt>
          <dd>{count('draft')}</dd>
        </div>
        <div className="nrd-stat">
          <dt>Unpublished</dt>
          <dd>{count('unpublished')}</dd>
        </div>
        <div className="nrd-stat">
          <dt>Deleted</dt>
          <dd>{deleted.length}</dd>
        </div>
      </dl>

      <ReporterArticles articles={articles} deleted={deleted} />
    </div>
  )
}
