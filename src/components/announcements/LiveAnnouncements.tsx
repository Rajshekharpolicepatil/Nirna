'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import type { Locale } from '@/i18n/config'
import { announcementPath, announcementsPath } from '@/lib/development/announcements'

type Item = { title: string; slug: string; category: string; summary: string | null; liveFrom: string | null; issuedByRole: string | null }
type Live = {
  texts: { banner: Record<string, string | null>; home: Record<string, string | null>; categories: Record<string, string | null> }
  emergency: Item[]
  latest: Item[]
}

/**
 * Live announcements, asked for once per page view and shared by the banner and the homepage strip
 * (pages are cached; this request is not, so alerts appear and disappear on time).
 */
const requests = new Map<Locale, Promise<Live | null>>()
function useLive(locale: Locale) {
  const [live, setLive] = useState<Live | null>(null)
  useEffect(() => {
    let request = requests.get(locale)
    if (!request) {
      request = fetch(`/api/announcements/live?lang=${locale}`)
        .then((r) => (r.ok ? (r.json() as Promise<Live>) : null))
        .catch(() => null)
      requests.set(locale, request)
      // A later page view asks again.
      setTimeout(() => requests.delete(locale), 30_000)
    }
    let active = true
    request.then((data) => active && setLive(data))
    return () => {
      active = false
    }
  }, [locale])
  return live
}

const categoryKey = (c: string) => c.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase())

/** Site-wide emergency banner while an emergency alert is live. The issuer is a role, never a person. */
export function EmergencyBanner({ locale }: { locale: Locale }) {
  const live = useLive(locale)
  if (!live?.emergency.length) return null
  const b = live.texts.banner
  return (
    <div className="bg-danger text-white">
      {live.emergency.map((a) => (
        <div key={a.slug} role="alert" className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
          <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold tracking-wide text-danger uppercase">{b.emergencyLabel}</span>
          <strong className="font-semibold">{a.title}</strong>
          {a.summary && <span className="opacity-95">{a.summary}</span>}
          <span className="text-xs opacity-90">— {a.issuedByRole === 'staff' ? b.issuedByStaff : b.issuedBySuperAdmin}</span>
          <Link href={announcementPath(locale, a.slug)} className="ms-auto font-semibold underline underline-offset-4">
            {b.readMore}
          </Link>
        </div>
      ))}
    </div>
  )
}

/** Homepage strip: the latest live announcements (nothing is shown when there are none). */
export function AnnouncementStrip({ locale }: { locale: Locale }) {
  const live = useLive(locale)
  if (!live?.latest.length) return null
  const h = live.texts.home
  return (
    <section aria-labelledby="home-announcements" className="mx-auto max-w-7xl px-4 pt-6">
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-(--shadow-card)">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="home-announcements" className="font-heading text-xl font-bold text-primary">
            {h.stripHeading}
          </h2>
          <Link href={announcementsPath(locale)} className="text-sm font-semibold text-primary hover:underline">
            {h.viewAll} →
          </Link>
        </div>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {live.latest.map((a) => (
            <li key={a.slug}>
              <Link href={announcementPath(locale, a.slug)} className="block rounded-xl bg-primary-soft/50 p-3 hover:bg-primary-soft">
                <span className="text-xs font-semibold text-ink-muted">{live.texts.categories[categoryKey(a.category)] || a.category}</span>
                <span className="mt-1 block font-semibold text-ink">{a.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
