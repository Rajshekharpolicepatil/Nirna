'use client'

import { useMemo, useState } from 'react'

import { PlaceCard } from '@/components/cards/PlaceCard'
import { Icon } from '@/components/shared/Icon'
import type { ResolvedImage } from '@/utilities/media'

export type DirectoryItem = {
  key: string
  href: string
  name: string
  altName?: string
  summary?: string
  locality?: string
  major: boolean
  category: string
  /** Up to a few verified services, shown as small tags. */
  tags?: string[]
  /** Verified public phone, shown on the card. */
  phone?: string
  image?: ResolvedImage
  placeholderAlt: string
}

/** 'all', 'major', 'other' or `cat-<index>` (a category filter). */
type Filter = string

type CategoryFilter = { label: string; categories: string[] }

type Props = {
  items: DirectoryItem[]
  filters: CategoryFilter[]
  altNameLang: string
  labels: {
    all: string
    major: string
    other: string
    location: string
    search: string
    empty: string
    noResults: string
    viewDetails: string
    placeholder: string
    illustrative: string
  }
}

function matches(item: DirectoryItem, f: Filter, filters: CategoryFilter[]) {
  if (f === 'all') return true
  if (f === 'major') return item.major
  if (f === 'other') return !item.major
  const cat = filters[Number(f.slice(4))]
  return Boolean(cat?.categories.includes(item.category))
}

/** Filter chips, location select, search and the card grid (all filtering in the browser). */
export function PlaceDirectoryClient({ items, filters, altNameLang, labels }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const [locality, setLocality] = useState('')
  const [query, setQuery] = useState('')

  // "Major / Other" only make sense once at least one entry is classified as major.
  const hasMajor = items.some((i) => i.major)
  const localities = useMemo(
    () =>
      [...new Set(items.map((i) => i.locality).filter((l): l is string => Boolean(l)))].sort(),
    [items],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return items.filter(
      (i) =>
        matches(i, filter, filters) &&
        (!locality || i.locality === locality) &&
        (!q ||
          `${i.name} ${i.altName ?? ''} ${i.summary ?? ''} ${i.locality ?? ''} ${i.tags?.join(' ') ?? ''}`
            .toLocaleLowerCase()
            .includes(q)),
    )
  }, [items, filter, locality, query, filters])

  /** Type badge on the card: the first category filter that covers the entry. */
  const badgeFor = (item: DirectoryItem) =>
    filters.find((f) => f.categories.includes(item.category))?.label

  if (items.length === 0) {
    return labels.empty ? (
      <p className="rounded-2xl border border-dashed border-border bg-surface px-5 py-8 text-center text-sm text-ink-muted">
        {labels.empty}
      </p>
    ) : null
  }

  const chip = (key: Filter, label: string) =>
    label && (
      <button
        key={key}
        type="button"
        aria-pressed={filter === key}
        onClick={() => setFilter(key)}
        className={`inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
          filter === key
            ? 'border-primary bg-primary text-primary-foreground shadow-sm'
            : 'border-border bg-surface text-ink hover:border-primary/50'
        }`}
      >
        {label}
      </button>
    )

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {chip('all', labels.all)}
          {hasMajor && chip('major', labels.major)}
          {hasMajor && chip('other', labels.other)}
          {filters.map((f, i) => chip(`cat-${i}`, f.label))}
          {localities.length > 0 && labels.location && (
            <label className="relative inline-flex shrink-0">
              <span className="sr-only">{labels.location}</span>
              <select
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className={`h-11 appearance-none rounded-full border bg-surface pr-10 pl-4 text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/20 ${
                  locality ? 'border-primary text-primary' : 'border-border text-ink'
                }`}
              >
                <option value="">{labels.location}</option>
                {localities.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <Icon
                name="chevronDown"
                className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
              />
            </label>
          )}
        </div>
        {labels.search && (
          <label className="relative block lg:w-64 lg:shrink-0">
            <span className="sr-only">{labels.search}</span>
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={labels.search}
              className="h-11 w-full rounded-full border border-border bg-surface pr-4 pl-11 text-sm shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
        )}
      </div>

      {visible.length === 0 ? (
        <p
          role="status"
          className="mt-6 rounded-2xl border border-border bg-surface px-5 py-8 text-center text-sm text-ink-muted"
        >
          {labels.noResults}
        </p>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((item) => (
            <li key={item.key}>
              <PlaceCard
                href={item.href}
                name={item.name}
                altName={item.altName}
                altNameLang={altNameLang}
                image={item.image}
                placeholderAlt={item.placeholderAlt}
                placeholderLabel={labels.placeholder}
                illustrativeLabel={labels.illustrative}
                description={item.summary}
                location={item.locality}
                actionLabel={labels.viewDetails}
                badge={filters.length ? { label: badgeFor(item) ?? '' } : null}
                phone={item.phone}
                tags={item.tags}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
