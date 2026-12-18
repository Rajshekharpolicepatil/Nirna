import Link from 'next/link'

import { ContactsDirectory, type Contact } from '@/components/contacts/ContactsDirectory'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { CONTACT_CATEGORIES, categoryKey } from '@/lib/contacts/categories'
import { displayPhone, telHref } from '@/lib/contacts/phone'
import type { ImportantContact, ImportantContactsBlock as Props } from '@/payload-types'
import { getImportantContacts } from '@/utilities/queries'
import { docPath } from '@/utilities/routes'

import { type BlockContext, formatDate } from '../shared'

/** The CMS page that holds the full list (/kn/contacts, /en/contacts). */
export const CONTACTS_SLUG = 'contacts'

const toContact = (d: ImportantContact): Contact => ({
  id: d.id,
  role: d.role ?? '',
  personName: d.personName || undefined,
  about: d.about || undefined,
  area: d.area || undefined,
  hours: d.hours || undefined,
  category: d.category,
  numbers: (d.numbers ?? []).map((n) => ({
    number: n.number,
    label: n.label || undefined,
    whatsapp: Boolean(n.whatsapp),
  })),
})

/** Group order first, then the order staff set within each group. */
const sortContacts = (list: Contact[], docs: ImportantContact[]) => {
  const rank = (c: string) => CONTACT_CATEGORIES.findIndex((x) => x.value === c)
  const order = new Map(docs.map((d) => [d.id, d.order ?? 10]))
  return [...list].sort(
    (a, b) =>
      rank(a.category) - rank(b.category) || (order.get(a.id) ?? 10) - (order.get(b.id) ?? 10),
  )
}

export async function ImportantContactsBlockComponent({
  block,
  locale,
}: { block: Props } & BlockContext) {
  const docs = await getImportantContacts(locale)
  const contacts = sortContacts(
    docs.map(toContact).filter((c) => c.role && c.numbers.length > 0),
    docs,
  )

  if (block.variant === 'home') {
    const sos = contacts.find((c) => c.category === 'emergency')
    const sosNumber = sos?.numbers[0]
    return (
      <section className="pt-6 pb-2 sm:pt-8">
        <Container>
          <div className="flex flex-col gap-4 rounded-2xl bg-surface p-5 shadow-(--shadow-card) sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              {block.heading && (
                <h2 className="font-heading text-xl font-bold text-primary sm:text-2xl">
                  {block.heading}
                </h2>
              )}
              {block.text && <p className="mt-1 text-sm text-ink-muted">{block.text}</p>}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              {sos && sosNumber && (
                <a
                  href={telHref(sosNumber.number)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-danger px-5 font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
                >
                  <Icon name="phone" className="size-5" />
                  {sos.role} <span className="tabular-nums">{displayPhone(sosNumber.number)}</span>
                </a>
              )}
              {block.buttonLabel && (
                <Link
                  href={docPath('pages', CONTACTS_SLUG, locale)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-primary bg-surface px-5 font-semibold text-primary hover:bg-primary-soft"
                >
                  {block.buttonLabel}
                  <Icon name="arrowRight" className="size-4" />
                </Link>
              )}
            </div>
          </div>
        </Container>
      </section>
    )
  }

  const l = block.labels ?? {}
  const g = (block.groups ?? {}) as Record<string, string | null | undefined>
  const groups = CONTACT_CATEGORIES.map((c) => ({
    value: c.value,
    label: g[categoryKey(c.value)] || c.label,
  }))
  const checked = docs
    .map((d) => d.lastChecked)
    .filter((d): d is string => Boolean(d))
    .sort()
    .at(-1)

  return (
    <section className="py-8 sm:py-10">
      <Container className="max-w-3xl">
        {contacts.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border bg-surface px-5 py-8 text-center text-ink-muted">
            {l.emptyText}
          </p>
        ) : (
          <ContactsDirectory
            contacts={contacts}
            groups={groups}
            labels={{
              searchPlaceholder: l.searchPlaceholder ?? '',
              allLabel: l.allLabel ?? '',
              callLabel: l.callLabel ?? '',
              copyLabel: l.copyLabel ?? '',
              copiedLabel: l.copiedLabel ?? '',
              whatsappLabel: l.whatsappLabel ?? '',
              noResultsText: l.noResultsText ?? '',
            }}
          />
        )}
        {checked && l.checkedOnLabel && (
          <p className="mt-6 flex items-center gap-2 text-xs text-ink-muted">
            <Icon name="calendar" className="size-4" />
            {l.checkedOnLabel} {formatDate(checked, locale)}
          </p>
        )}
      </Container>
    </section>
  )
}
