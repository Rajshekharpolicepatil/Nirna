'use client'

import Link from 'next/link'
import { useRef, useState, useSyncExternalStore } from 'react'

import { Icon } from '@/components/shared/Icon'
import { whatsappLink, WhatsAppButton } from '@/components/shared/WhatsAppButton'
import { addDays, type Day, dayAsDate, INDIA_TZ, todayIst, weekStart } from '@/lib/calendar/days'
import type { CalendarItem } from '@/lib/calendar/items'
import { CALENDAR_GROUPS, type CalendarGroup } from '@/lib/calendar/kinds'
import { addToPhone } from '@/lib/calendar/phone'

import { GROUP_STYLE, itemWhen, repeatText, statusText, type CalendarLabels } from './format'

/** How far ahead the "Next 7 days" section reaches. */
const NEXT_DAYS = 7

// Today in India, read on the phone (the page may have been saved days ago for offline use).
const noSubscribe = () => () => {}

/**
 * The Village Calendar page: a week strip with dots, filter buttons, then Today / Next 7 days /
 * Later (and Earlier, folded). A repeating date shows every time in the next week, but only once
 * under "Later" so the list stays short. Tapping an item opens its details with "Add to my phone".
 */
export function VillageCalendar({
  items,
  serverToday,
  localeTag,
  labels,
  groupNames,
}: {
  items: CalendarItem[]
  serverToday: Day
  localeTag: string
  labels: CalendarLabels
  groupNames: Record<CalendarGroup, string>
}) {
  const today = useSyncExternalStore(
    noSubscribe,
    () => todayIst(),
    () => serverToday,
  )
  const [group, setGroup] = useState<CalendarGroup | null>(null)
  const [week, setWeek] = useState<Day | null>(null)
  const [picked, setPicked] = useState<Day | null>(null)
  const [open, setOpen] = useState<CalendarItem | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  const fmt = (day: Day, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(localeTag, { timeZone: INDIA_TZ, ...opts }).format(dayAsDate(day))

  const shown = group ? items.filter((i) => i.group === group) : items
  const groupsPresent = CALENDAR_GROUPS.filter((g) => items.some((i) => i.group === g))
  const covers = (i: CalendarItem, day: Day) => i.day <= day && (i.endDay ?? i.day) >= day

  // Week strip
  const thisWeek = weekStart(today)
  const monday = week ?? thisWeek
  const days = Array.from({ length: 7 }, (_, n) => addDays(monday, n))
  const firstWeek = weekStart(items[0]?.day ?? today)
  const lastWeek = weekStart(items.at(-1)?.day ?? today)

  // Sections
  const endNext = addDays(today, NEXT_DAYS)
  const todayItems = shown.filter((i) => covers(i, today))
  const nextItems = shown.filter((i) => i.day > today && i.day <= endNext)
  const seen = new Set(nextItems.map((i) => i.series).filter(Boolean))
  const laterItems = shown.filter((i) => {
    if (i.day <= endNext) return false
    if (!i.series) return true
    if (seen.has(i.series)) return i.status !== 'scheduled' || Boolean(i.movedFrom) // only its changed days
    seen.add(i.series)
    return true
  })
  const earlierItems = shown.filter((i) => (i.endDay ?? i.day) < today && !i.series).reverse()
  const pickedItems = picked ? shown.filter((i) => covers(i, picked)) : []

  const show = (item: CalendarItem) => {
    setOpen(item)
    dialog.current?.showModal()
  }

  const row = (item: CalendarItem, on?: Day) => {
    const off = item.status !== 'scheduled'
    const day = on && item.day < on ? on : item.day
    return (
      <li key={`${item.id}-${on ?? ''}`}>
        <button
          type="button"
          onClick={() => show(item)}
          className="flex w-full items-stretch gap-3 rounded-xl border border-border bg-surface p-3 text-left shadow-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className={`flex w-13 shrink-0 flex-col items-center justify-center rounded-lg py-1 ${GROUP_STYLE[item.group].soft}`}
          >
            <span className="text-xs leading-tight">{fmt(day, { weekday: 'short' })}</span>
            <span className="text-xl leading-tight font-bold tabular-nums">
              {fmt(day, { day: 'numeric' })}
            </span>
            <span className="text-xs leading-tight">{fmt(day, { month: 'short' })}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={`block font-semibold text-ink ${off ? 'line-through decoration-2 opacity-70' : ''}`}
            >
              {item.title}
            </span>
            {off && (
              <span className="mt-1 inline-block rounded-full bg-warning-bg px-2 py-0.5 text-xs font-semibold text-warning-ink">
                {statusText(item, labels, fmt)}
              </span>
            )}
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <Icon name="clock" className="size-4 shrink-0" />
                {itemWhen(item, labels, fmt, localeTag)}
              </span>
              {item.place && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <Icon name="pin" className="size-4 shrink-0" />
                  <span className="truncate">{item.place}</span>
                </span>
              )}
              {item.repeat && (
                <span className="inline-flex items-center gap-1">
                  <Icon name="repeat" className="size-4 shrink-0" />
                  {repeatText(item, labels, fmt)}
                </span>
              )}
            </span>
          </span>
          <span className="sr-only">{groupNames[item.group]}</span>
        </button>
      </li>
    )
  }

  const section = (title: string, list: CalendarItem[], on?: Day) =>
    list.length > 0 && (
      <section className="mt-6" aria-label={title}>
        <h2 className="font-heading text-lg font-bold text-primary">{title}</h2>
        <ul className="mt-2 space-y-2">{list.map((i) => row(i, on))}</ul>
      </section>
    )

  const chip = (value: CalendarGroup | null, label: string) => (
    <button
      key={value ?? 'all'}
      type="button"
      aria-pressed={group === value}
      onClick={() => setGroup(value)}
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
        group === value
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-surface text-ink'
      }`}
    >
      {value && <span className={`size-2.5 rounded-full ${GROUP_STYLE[value].dot}`} aria-hidden />}
      {label}
    </button>
  )

  const nothing = !todayItems.length && !nextItems.length && !laterItems.length

  return (
    <div>
      {/* Week strip */}
      <div className="rounded-2xl bg-surface p-2 shadow-(--shadow-card)">
        <div className="flex items-center justify-between px-1 pb-1">
          <button
            type="button"
            onClick={() => setWeek(addDays(monday, -7))}
            disabled={monday <= firstWeek && monday <= thisWeek}
            aria-label={labels.prevWeekLabel}
            className="inline-flex size-10 items-center justify-center rounded-full text-primary hover:bg-primary-soft disabled:opacity-30"
          >
            <Icon name="chevronDown" className="size-5 rotate-90" />
          </button>
          <span className="text-sm font-semibold text-ink">
            {fmt(monday, { day: 'numeric', month: 'short' })} –{' '}
            {fmt(addDays(monday, 6), { day: 'numeric', month: 'short' })}
          </span>
          <button
            type="button"
            onClick={() => setWeek(addDays(monday, 7))}
            disabled={monday >= lastWeek && monday >= thisWeek}
            aria-label={labels.nextWeekLabel}
            className="inline-flex size-10 items-center justify-center rounded-full text-primary hover:bg-primary-soft disabled:opacity-30"
          >
            <Icon name="chevronDown" className="size-5 -rotate-90" />
          </button>
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {days.map((d) => {
            const dots = [
              ...new Set(
                shown
                  .filter((i) => covers(i, d) && i.status !== 'cancelled' && i.status !== 'moved')
                  .map((i) => i.group),
              ),
            ]
            const isToday = d === today
            const isPicked = d === picked
            return (
              <li key={d}>
                <button
                  type="button"
                  onClick={() => setPicked(isPicked ? null : d)}
                  aria-pressed={isPicked}
                  aria-label={fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}
                  className={`flex h-16 w-full flex-col items-center justify-center rounded-xl ${
                    isPicked
                      ? 'bg-primary text-primary-foreground'
                      : isToday
                        ? 'bg-primary-soft text-primary'
                        : 'text-ink'
                  }`}
                >
                  <span className="text-[11px] leading-tight">{fmt(d, { weekday: 'narrow' })}</span>
                  <span
                    className={`text-lg leading-tight tabular-nums ${isToday ? 'font-bold' : ''}`}
                  >
                    {fmt(d, { day: 'numeric' })}
                  </span>
                  <span className="mt-0.5 flex h-1.5 gap-0.5" aria-hidden>
                    {dots.slice(0, 3).map((g) => (
                      <span
                        key={g}
                        className={`size-1.5 rounded-full ${isPicked ? 'bg-primary-foreground' : GROUP_STYLE[g].dot}`}
                      />
                    ))}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {/* Filters */}
      {groupsPresent.length > 1 && (
        <div className="-mx-4 mt-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1">
          {chip(null, labels.allLabel)}
          {groupsPresent.map((g) => chip(g, groupNames[g]))}
        </div>
      )}

      {picked ? (
        <section className="mt-6" aria-live="polite">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-bold text-primary">
              {fmt(picked, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h2>
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="inline-flex h-10 items-center gap-1 rounded-full border border-border px-3 text-sm font-semibold text-ink"
            >
              <Icon name="close" className="size-4" />
              {labels.closeLabel}
            </button>
          </div>
          {pickedItems.length ? (
            <ul className="mt-2 space-y-2">{pickedItems.map((i) => row(i, picked))}</ul>
          ) : (
            <p className="mt-2 rounded-xl border border-dashed border-border bg-surface px-4 py-6 text-center text-ink-muted">
              {labels.emptyText}
            </p>
          )}
        </section>
      ) : (
        <>
          {section(labels.todayLabel, todayItems, today)}
          {section(labels.nextDaysLabel, nextItems)}
          {section(labels.laterLabel, laterItems)}
          {nothing && (
            <p className="mt-6 rounded-2xl border border-dashed border-border bg-surface px-5 py-8 text-center text-ink-muted">
              {labels.emptyText}
            </p>
          )}
          {earlierItems.length > 0 && (
            <details className="group mt-8">
              <summary className="flex h-11 cursor-pointer list-none items-center gap-2 font-semibold text-ink-muted">
                <Icon
                  name="chevronDown"
                  className="size-5 transition-transform group-open:rotate-180"
                />
                {labels.earlierLabel} ({earlierItems.length})
              </summary>
              <ul className="mt-2 space-y-2 opacity-80">{earlierItems.map((i) => row(i))}</ul>
            </details>
          )}
        </>
      )}

      {/* Details sheet: a native dialog, so Back/Escape and screen readers work as usual. */}
      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        aria-labelledby="calendar-sheet-title"
        className="mx-auto mt-auto mb-0 w-full max-w-lg rounded-t-2xl bg-surface p-0 text-ink backdrop:bg-black/50 sm:my-auto sm:rounded-2xl"
      >
        {open && (
          <Sheet
            item={open}
            labels={labels}
            groupName={groupNames[open.group]}
            fmt={fmt}
            localeTag={localeTag}
            onClose={() => dialog.current?.close()}
          />
        )}
      </dialog>
    </div>
  )
}

function Sheet({
  item,
  labels,
  groupName,
  fmt,
  localeTag,
  onClose,
}: {
  item: CalendarItem
  labels: CalendarLabels
  groupName: string
  fmt: (day: Day, opts: Intl.DateTimeFormatOptions) => string
  localeTag: string
  onClose: () => void
}) {
  const off = item.status !== 'scheduled'
  const pageUrl = () => (item.href ? new URL(item.href, location.origin).href : location.href)
  const when = `${fmt(item.day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${itemWhen(item, labels, fmt, localeTag)}`
  const message = () => [item.title, when, item.place, pageUrl()].filter(Boolean).join('\n')

  return (
    <div className="max-h-[85dvh] overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex items-start gap-3">
        <span
          className={`mt-1.5 size-3 shrink-0 rounded-full ${GROUP_STYLE[item.group].dot}`}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-muted">{groupName}</p>
          <h2
            id="calendar-sheet-title"
            className={`font-heading text-xl font-bold text-ink ${off ? 'line-through decoration-2 opacity-70' : ''}`}
          >
            {item.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={labels.closeLabel}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-surface-muted"
        >
          <Icon name="close" className="size-5" />
        </button>
      </div>

      {off && (
        <p className="mt-3 rounded-lg bg-warning-bg px-3 py-2 text-sm font-semibold text-warning-ink">
          {statusText(item, labels, fmt)}
          {item.statusNote && <span className="block font-normal">{item.statusNote}</span>}
        </p>
      )}

      <ul className="mt-4 space-y-3 text-base">
        <li className="flex gap-3">
          <Icon name="calendar" className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>{when}</span>
        </li>
        {item.repeat && (
          <li className="flex gap-3">
            <Icon name="repeat" className="mt-0.5 size-5 shrink-0 text-primary" />
            <span>{repeatText(item, labels, fmt)}</span>
          </li>
        )}
        {item.place && (
          <li className="flex gap-3">
            <Icon name="pin" className="mt-0.5 size-5 shrink-0 text-primary" />
            <span>{item.place}</span>
          </li>
        )}
      </ul>
      {item.note && <p className="mt-4 whitespace-pre-line text-ink-muted">{item.note}</p>}

      <div className="mt-5 grid gap-2">
        {item.status !== 'cancelled' && (
          <button
            type="button"
            onClick={() => addToPhone(item, pageUrl())}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 font-bold text-primary-foreground hover:bg-primary-hover"
          >
            <Icon name="calendarPlus" className="size-5" />
            {labels.addToPhoneLabel}
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <WhatsAppButton
            label={labels.shareLabel}
            size="lg"
            onClick={() => window.open(whatsappLink(message()), '_blank', 'noopener,noreferrer')}
          />
          {item.href ? (
            <Link
              href={item.href}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary-soft"
            >
              {labels.detailsLabel}
              <Icon name="arrowRight" className="size-4" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      </div>
    </div>
  )
}
