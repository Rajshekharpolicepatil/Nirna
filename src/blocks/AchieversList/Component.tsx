import Link from 'next/link'

import { achievementFields } from '@/collections/news/options'
import { AchieverCard, type AchieverCardData } from '@/components/news/AchieverCard'
import { Container } from '@/components/shared/Container'
import type { AchieversListBlock as AchieversListBlockProps, News } from '@/payload-types'
import { resolveImage } from '@/utilities/media'
import { getAchievementYears, getAchievers } from '@/utilities/newsQueries'
import { docPath } from '@/utilities/routes'

import type { BlockContext } from '../shared'
import { achieverLabels } from './labels'

/** Card data for one achievement (shared with the homepage "Village Pride" strip). */
export function achieverCard(
  doc: News,
  locale: BlockContext['locale'],
  labels?: ReturnType<typeof achieverLabels>,
): AchieverCardData {
  const a = doc.achievement ?? {}
  const meta = labels
    ? [a.field && labels.field[a.field], a.level && labels.level[a.level]]
        .filter(Boolean)
        .join(' · ')
    : undefined
  return {
    href: docPath('news', doc.slug, locale),
    name: a.achieverName || doc.title || '',
    award: a.award || doc.summary,
    meta: meta || undefined,
    year: a.year,
    image: resolveImage(doc.featuredImage),
  }
}

/** "Our Achievers": every published achievement, filtered by field and year (from the address). */
export async function AchieversListBlockComponent({
  block,
  locale,
  t,
  view,
}: { block: AchieversListBlockProps } & BlockContext) {
  const labels = achieverLabels(block)
  const field = achievementFields.some((f) => f.value === view?.query?.field)
    ? view!.query!.field!
    : ''
  const yearNum = Number(view?.query?.year)
  const years = await getAchievementYears(locale)
  const year = years.includes(yearNum) ? yearNum : undefined
  const page = Math.max(1, Number(view?.query?.page) || 1)
  const list = await getAchievers(locale, {
    field: field || undefined,
    year,
    page,
    limit: block.pageSize ?? 12,
  })
  const filtered = Boolean(field || year || page > 1)

  const base = `/${locale}/achievers`
  const href = (extra: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams()
    const merged = { field: field || undefined, year, ...extra }
    for (const [k, v] of Object.entries(merged))
      if (v !== undefined && v !== '' && !(k === 'page' && Number(v) === 1)) p.set(k, String(v))
    const s = p.toString()
    return s ? `${base}?${s}` : base
  }
  const chip = (active: boolean) =>
    `inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
      active
        ? 'border-primary bg-primary text-primary-foreground'
        : 'border-border bg-surface text-ink hover:border-primary/50'
    }`
  const placeholder = (name: string) => ({
    label: t.placeholder.photo,
    illustrative: t.placeholder.illustrative,
    alt: t.placeholder.photoAlt(name),
  })

  return (
    <section className="py-8 sm:py-10">
      <Container>
        <nav
          aria-label={block.allFieldsLabel ?? undefined}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <Link
            href={href({ field: undefined, page: undefined })}
            className={chip(!field)}
            aria-current={!field ? 'true' : undefined}
          >
            {block.allFieldsLabel}
          </Link>
          {achievementFields
            .filter((f) => labels.field[f.value])
            .map((f) => (
              <Link
                key={f.value}
                href={href({ field: f.value, page: undefined })}
                className={chip(field === f.value)}
                aria-current={field === f.value ? 'true' : undefined}
              >
                {labels.field[f.value]}
              </Link>
            ))}
        </nav>
        {years.length > 1 && (
          <nav
            aria-label={block.yearLabel ?? undefined}
            className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
          >
            <Link
              href={href({ year: undefined, page: undefined })}
              className={chip(!year)}
              aria-current={!year ? 'true' : undefined}
            >
              {block.allYearsLabel}
            </Link>
            {years.map((y) => (
              <Link
                key={y}
                href={href({ year: y, page: undefined })}
                className={chip(year === y)}
                aria-current={year === y ? 'true' : undefined}
              >
                {y}
              </Link>
            ))}
          </nav>
        )}

        {list.docs.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center text-ink-muted">
            <p>{filtered ? block.noResultsText : block.emptyText}</p>
          </div>
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {(list.docs as News[]).map((doc) => {
              const item = achieverCard(doc, locale, labels)
              return (
                <li key={doc.id}>
                  <AchieverCard item={item} placeholder={placeholder(item.name)} />
                </li>
              )
            })}
          </ul>
        )}
        {list.totalPages > 1 && (
          <nav
            aria-label={block.pageLabel?.replace(/\{.*?\}/g, '').trim() || undefined}
            className="mt-6 flex items-center justify-center gap-3 text-sm"
          >
            {list.hasPrevPage && (
              <Link href={href({ page: page - 1 })} className={chip(false)}>
                ← {block.previousLabel}
              </Link>
            )}
            <span className="text-ink-muted">
              {(block.pageLabel ?? '{page} / {total}')
                .replace('{page}', String(list.page))
                .replace('{total}', String(list.totalPages))}
            </span>
            {list.hasNextPage && (
              <Link href={href({ page: page + 1 })} className={chip(false)}>
                {block.nextLabel} →
              </Link>
            )}
          </nav>
        )}
      </Container>
    </section>
  )
}
