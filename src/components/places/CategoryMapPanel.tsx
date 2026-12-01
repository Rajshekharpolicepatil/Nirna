'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { useId, useMemo, useState } from 'react'

import { GroupIcon } from '@/components/map/GroupIcon'
import { distanceKm, type MapGroup, type MapPoint, OPTIONAL_GROUPS } from '@/components/map/config'
import { Icon } from '@/components/shared/Icon'
import { directionsUrl } from '@/utilities/routes'

const LeafletMap = dynamic(() => import('@/components/map/LeafletMap'), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-primary-soft" />,
})

type Props = {
  points: MapPoint[]
  view: { center: [number, number]; zoom: number; verified: boolean }
  groups: MapGroup[]
  listLimit: number
  /** BCP 47 tag for number formatting ("1.2 km"). */
  localeTag: string
  labels: {
    groups: Record<MapGroup, string>
    /** Names of single kinds with their own icon (Temple, Church, Masjid). */
    categories?: Record<string, string>
    emptyText: string
    viewDetails: string
    directions: string
    mapAriaLabel: string
    nearMe: string
    nearMeNote: string
    nearMeError: string
    youAreHere: string
  }
}

type NearState = 'idle' | 'locating' | 'error'

/**
 * Compact map with a short list of the same locations. "Near me" asks the browser for the
 * visitor's position and sorts the list by distance — the position stays in this page's memory
 * and is never sent to the server or stored.
 */
export function CategoryMapPanel({ points, view, groups, listLimit, localeTag, labels }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [user, setUser] = useState<[number, number] | null>(null)
  const [near, setNear] = useState<NearState>('idle')
  const noteId = useId()

  const listed = useMemo(() => {
    const withDistance = points.map((p) => ({
      point: p,
      km: user ? distanceKm(user, [p.lat, p.lng]) : null,
    }))
    if (user) withDistance.sort((a, b) => (a.km ?? 0) - (b.km ?? 0))
    return withDistance.slice(0, listLimit)
  }, [points, user, listLimit])

  const showList = listLimit > 0 && listed.length > 0
  const km = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 1 })

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setNear('error')
      return
    }
    setNear('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUser([pos.coords.latitude, pos.coords.longitude])
        setNear('idle')
      },
      () => setNear('error'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    )
  }

  const canNearMe = Boolean(labels.nearMe) && points.length > 0

  return (
    // grid-cols-1 = one column of at most the available width: without it the single (implicit,
    // content-sized) column grew to the full length of a long place name on phones.
    <div className={`grid grid-cols-1 gap-5 ${showList ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]' : ''}`}>
      <div className="relative isolate h-[22rem] overflow-hidden rounded-2xl border border-border shadow-(--shadow-card) sm:h-[26rem]">
        <LeafletMap
          points={points}
          view={view}
          selectedId={selectedId}
          onSelect={setSelectedId}
          viewDetailsLabel={labels.viewDetails}
          ariaLabel={labels.mapAriaLabel}
          categoryLabels={labels.categories}
          userLocation={user}
          userLocationLabel={labels.youAreHere}
        />
        {groups.length > 1 && (
          <ul className="pointer-events-none absolute top-3 right-3 z-[500] hidden space-y-1.5 rounded-xl bg-white/95 px-4 py-3 text-sm shadow-md md:block">
            {groups.filter((g) => !OPTIONAL_GROUPS.includes(g) || points.some((p) => p.group === g)).map((g) => (
              <li key={g} className="flex items-center gap-2">
                <GroupIcon group={g} className="size-4" />
                {labels.groups[g]}
              </li>
            ))}
          </ul>
        )}
        {points.length === 0 && labels.emptyText && (
          <p className="pointer-events-none absolute inset-x-4 top-1/2 z-[500] mx-auto max-w-sm -translate-y-1/2 rounded-xl bg-white/95 px-4 py-3 text-center text-sm text-ink-muted shadow-md">
            {labels.emptyText}
          </p>
        )}
      </div>

      {(showList || canNearMe) && (
        <div className="min-w-0 space-y-3">
          {canNearMe && (
            <div>
              <button
                type="button"
                onClick={locate}
                disabled={near === 'locating'}
                aria-describedby={labels.nearMeNote ? noteId : undefined}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-primary bg-surface px-5 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft disabled:opacity-60"
              >
                <Icon name="navigation" className={`size-4 ${near === 'locating' ? 'animate-pulse' : ''}`} />
                {labels.nearMe}
              </button>
              {labels.nearMeNote && (
                <p id={noteId} className="mt-1.5 text-center text-xs text-ink-muted">
                  {labels.nearMeNote}
                </p>
              )}
              {near === 'error' && labels.nearMeError && (
                <p role="alert" className="mt-1.5 text-center text-xs text-red-700">
                  {labels.nearMeError}
                </p>
              )}
            </div>
          )}

          {showList && (
            <ul className="space-y-2.5">
              {listed.map(({ point: p, km: d }) => (
                <li
                  key={p.id}
                  className={`flex items-center gap-3 rounded-xl border bg-surface p-2.5 shadow-sm ${
                    selectedId === p.id ? 'border-primary ring-2 ring-primary/15' : 'border-border'
                  }`}
                >
                  <span className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-soft">
                    {p.image ? (
                      <Image src={p.image.src} alt={p.image.alt} fill sizes="56px" className="object-cover" />
                    ) : (
                      <GroupIcon group={p.group} category={p.category} className="size-7" />
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate font-semibold text-ink">{p.name}</span>
                    <span className="flex flex-wrap gap-x-2 text-xs text-ink-muted">
                      {((p.category && labels.categories?.[p.category]) || labels.groups[p.group]) && (
                        <span className="inline-flex items-center gap-1">
                          <GroupIcon group={p.group} category={p.category} className="size-3.5" />
                          {(p.category && labels.categories?.[p.category]) || labels.groups[p.group]}
                        </span>
                      )}
                      {d != null && <span className="font-semibold text-primary">{km.format(d)} km</span>}
                    </span>
                  </button>
                  {labels.directions && (
                    <a
                      href={directionsUrl(p.lat, p.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${labels.directions}: ${p.name}`}
                      title={labels.directions}
                      className="rounded-full p-2 text-ink hover:bg-primary-soft hover:text-primary"
                    >
                      <Icon name="navigation" className="size-5" />
                    </a>
                  )}
                  {p.href && (
                    <Link
                      href={p.href}
                      aria-label={`${labels.viewDetails}: ${p.name}`}
                      className="rounded-full p-2 text-ink hover:bg-primary-soft hover:text-primary"
                    >
                      <Icon name="arrowRight" className="size-5" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
