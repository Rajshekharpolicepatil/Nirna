'use client'

import { useState } from 'react'

import { Icon, type IconName } from '@/components/shared/Icon'
import { WhatsAppButton, whatsappLink } from '@/components/shared/WhatsAppButton'
import { displayPhone, telHref } from '@/lib/contacts/phone'

export type ContactNumber = { number: string; label?: string; whatsapp: boolean }
export type Contact = {
  id: number
  role: string
  personName?: string
  about?: string
  area?: string
  hours?: string
  category: string
  numbers: ContactNumber[]
}
export type DirectoryLabels = {
  searchPlaceholder: string
  allLabel: string
  callLabel: string
  copyLabel: string
  copiedLabel: string
  whatsappLabel: string
  noResultsText: string
}

/** One icon per group (drawn in the current text colour). */
const ICONS: Record<string, IconName> = {
  emergency: 'alert',
  health: 'medical',
  panchayat: 'home',
  'power-water': 'bolt',
  education: 'graduation',
  farming: 'trees',
  transport: 'navigation',
  other: 'phone',
}

/** Search ignores case, spaces and dashes, so "98765" finds "98765 43210". */
const squash = (s: string) => s.toLowerCase().replace(/[\s\-–—.]/g, '')

const callAria = (callLabel: string, c: Contact, n: ContactNumber) =>
  [callLabel, c.role, n.label, displayPhone(n.number)].filter(Boolean).join(' – ')

/** The green round call button (opens the phone's dialler with the number filled in). */
function CallButton({ contact, n, label }: { contact: Contact; n: ContactNumber; label: string }) {
  return (
    <a
      href={telHref(n.number)}
      aria-label={callAria(label, contact, n)}
      className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <Icon name="phone" className="size-6" />
    </a>
  )
}

/** Computers have no dialler: a small "Copy number" button next to the number. */
function CopyNumber({ n, labels }: { n: ContactNumber; labels: DirectoryLabels }) {
  const [copied, setCopied] = useState(false)
  if (!labels.copyLabel) return null
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(displayPhone(n.number))
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          // Copy blocked: the number is on screen to note down.
        }
      }}
      className="hidden h-9 items-center gap-1 rounded-full border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-primary pointer-fine:inline-flex"
    >
      <Icon name={copied ? 'check' : 'copy'} className="size-4" />
      {copied ? labels.copiedLabel || labels.copyLabel : labels.copyLabel}
    </button>
  )
}

function NumberActions({
  contact,
  n,
  labels,
}: {
  contact: Contact
  n: ContactNumber
  labels: DirectoryLabels
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {n.whatsapp && labels.whatsappLabel && (
        <WhatsAppButton
          variant="icon"
          label={`${labels.whatsappLabel} – ${contact.role}`}
          href={whatsappLink('', n.number)}
        />
      )}
      <CallButton contact={contact} n={n} label={labels.callLabel} />
    </div>
  )
}

/** One person or service: who it is, then one row per number, each with its own buttons. */
function ContactRow({ contact, labels }: { contact: Contact; labels: DirectoryLabels }) {
  if (!contact.numbers.length) return null
  const meta = [contact.area, contact.hours].filter(Boolean).join(' · ')
  return (
    <li className="border-t border-border py-4 first:border-t-0">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Icon name={ICONS[contact.category] ?? 'phone'} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words text-ink">{contact.role}</p>
          {contact.personName && (
            <p className="text-sm break-words text-ink">{contact.personName}</p>
          )}
          {contact.about && <p className="text-sm break-words text-ink-muted">{contact.about}</p>}
          {meta && <p className="text-xs break-words text-ink-muted">{meta}</p>}
        </div>
      </div>
      <ul className="mt-3 space-y-2 sm:pl-13">
        {contact.numbers.map((n, i) => (
          <li
            key={`${n.number}-${i}`}
            className="flex items-center gap-2 rounded-xl bg-surface-muted py-2 pr-2 pl-3 min-[360px]:gap-3 min-[360px]:pl-4"
          >
            <p className="min-w-0 flex-1">
              {n.label && (
                <span className="block text-xs break-words text-ink-muted">{n.label}</span>
              )}
              <span className="flex flex-wrap items-center gap-2 text-base font-semibold whitespace-nowrap text-ink tabular-nums min-[360px]:text-lg min-[360px]:tracking-wide">
                {displayPhone(n.number)}
                <CopyNumber n={n} labels={labels} />
              </span>
            </p>
            <NumberActions contact={contact} n={n} labels={labels} />
          </li>
        ))}
      </ul>
    </li>
  )
}

/** Red card for an emergency number, always at the top. */
function EmergencyCard({ contact, labels }: { contact: Contact; labels: DirectoryLabels }) {
  const first = contact.numbers[0]
  if (!first) return null
  return (
    <li>
      <a
        href={telHref(first.number)}
        aria-label={callAria(labels.callLabel, contact, first)}
        className="flex items-center gap-3 rounded-2xl bg-danger p-4 text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
      >
        <Icon name="alert" className="size-6 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold break-words">
            {contact.role} <span className="tabular-nums">{displayPhone(first.number)}</span>
          </span>
          {contact.about && (
            <span className="block text-sm break-words opacity-95">{contact.about}</span>
          )}
        </span>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-danger">
          <Icon name="phone" className="size-6" />
        </span>
      </a>
    </li>
  )
}

/**
 * The Important phone numbers list: emergency cards on top, then search and group filters.
 * Everything is in the page's HTML, so the numbers show and the call buttons work even before
 * (or without) the page's script; search and filters are added on top.
 */
export function ContactsDirectory({
  contacts,
  groups,
  labels,
}: {
  contacts: Contact[]
  /** Groups in display order, with their public names. */
  groups: { value: string; label: string }[]
  labels: DirectoryLabels
}) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<string | null>(null)

  const emergency = contacts.filter((c) => c.category === 'emergency')
  const others = contacts.filter((c) => c.category !== 'emergency')
  const usedGroups = groups.filter(
    (g) => g.value !== 'emergency' && others.some((c) => c.category === g.value),
  )

  const q = squash(query)
  const visible = others.filter((c) => {
    if (group && c.category !== group) return false
    if (!q) return true
    const haystack = [
      c.role,
      c.personName,
      c.about,
      c.area,
      ...c.numbers.flatMap((n) => [n.label, n.number]),
    ]
    return haystack.some((h) => h && squash(h).includes(q))
  })

  const chip = (active: boolean) =>
    `inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-primary ${
      active
        ? 'border-primary bg-primary text-primary-foreground'
        : 'border-border bg-surface text-ink hover:border-primary'
    }`

  return (
    <div className="space-y-5">
      {emergency.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {emergency.map((c) => (
            <EmergencyCard key={c.id} contact={c} labels={labels} />
          ))}
        </ul>
      )}

      {others.length > 0 && (
        <>
          <div className="space-y-3">
            <label className="relative block">
              <span className="sr-only">{labels.searchPlaceholder}</span>
              <Icon
                name="search"
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={labels.searchPlaceholder}
                className="h-12 w-full rounded-full border border-border bg-surface pr-4 pl-12 text-base text-ink placeholder:text-ink-muted focus:border-primary focus:outline-2 focus:outline-primary"
              />
            </label>
            {usedGroups.length > 1 && (
              <div
                className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1"
                role="group"
              >
                <button
                  type="button"
                  aria-pressed={group === null}
                  onClick={() => setGroup(null)}
                  className={chip(group === null)}
                >
                  {labels.allLabel}
                </button>
                {usedGroups.map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    aria-pressed={group === g.value}
                    onClick={() => setGroup(group === g.value ? null : g.value)}
                    className={chip(group === g.value)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visible.length === 0 ? (
            <p
              className="rounded-2xl border border-dashed border-border bg-surface px-5 py-8 text-center text-ink-muted"
              role="status"
            >
              {labels.noResultsText}
            </p>
          ) : (
            <div className="space-y-6">
              {usedGroups
                .filter((g) => visible.some((c) => c.category === g.value))
                .map((g) => (
                  <section
                    key={g.value}
                    aria-label={g.label}
                    className="rounded-2xl bg-surface px-4 shadow-(--shadow-card) sm:px-5"
                  >
                    <h2 className="pt-4 text-sm font-bold tracking-wide text-ink-muted">
                      {g.label}
                    </h2>
                    <ul>
                      {visible
                        .filter((c) => c.category === g.value)
                        .map((c) => (
                          <ContactRow key={c.id} contact={c} labels={labels} />
                        ))}
                    </ul>
                  </section>
                ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
