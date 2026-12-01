import Link from 'next/link'

import { accountHref } from '@/auth/paths'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import type { ResidentServicesBlock as ResidentServicesBlockProps } from '@/payload-types'

import type { BlockContext } from '../shared'
import { ResidentServicesActions } from './Actions'
import { RESIDENT_SERVICE_LINKS } from './config'

/** What a free resident account gives, with Create account / Sign in (all wording from the CMS). */
export function ResidentServicesBlockComponent({
  block,
  locale,
}: { block: ResidentServicesBlockProps } & BlockContext) {
  if (!block.heading) return null
  const items = (block.items ?? []).filter((item) => item.title)
  const headingId = `resident-services-${block.id ?? 'x'}`
  const action = (label: string | null | undefined, page: 'register' | 'login' | 'dashboard') =>
    label ? { label, href: accountHref(locale, page) } : null

  return (
    <section className="py-8 sm:py-12" aria-labelledby={headingId}>
      <Container>
        <div className="rounded-3xl border border-primary/15 bg-primary-soft p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-center">
            <div>
              <h2
                id={headingId}
                className="font-heading text-2xl font-bold text-primary sm:text-3xl"
              >
                {block.heading}
              </h2>
              {block.text && (
                <p className="mt-3 text-base text-ink-muted sm:text-lg">{block.text}</p>
              )}
              <ResidentServicesActions
                register={action(block.registerLabel, 'register')}
                signIn={action(block.signInLabel, 'login')}
                account={action(block.accountLabel, 'dashboard')}
              />
            </div>
            {items.length > 0 && (
              <ul className={`grid gap-3 ${items.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {items.map((item, i) => {
                  // A card that is open and has a page becomes a link to it.
                  const href = item.service && !item.comingSoon ? `/${locale}${RESIDENT_SERVICE_LINKS[item.service]}` : null
                  const body = (
                    <>
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                        <Icon name={item.icon} className="size-6" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                          {item.title}
                          {item.comingSoon && block.comingSoonLabel && (
                            <span className="rounded-full bg-accent/25 px-2 py-0.5 text-xs font-semibold text-warning-ink">
                              {block.comingSoonLabel}
                            </span>
                          )}
                          {href && <Icon name="arrowRight" className="size-4 text-primary" />}
                        </span>
                        {item.description && <span className="mt-1 block text-sm text-ink-muted">{item.description}</span>}
                      </span>
                    </>
                  )
                  const span = items.length === 3 && i === 0 ? 'sm:col-span-2' : ''
                  return (
                    <li key={item.id ?? i} className={span}>
                      {href ? (
                        <Link
                          href={href}
                          className="flex h-full gap-3 rounded-2xl border border-transparent bg-surface p-4 shadow-(--shadow-card) transition-colors hover:border-primary/40"
                        >
                          {body}
                        </Link>
                      ) : (
                        <div className="flex h-full gap-3 rounded-2xl bg-surface p-4 shadow-(--shadow-card)">{body}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </Container>
    </section>
  )
}
