import type { ReactNode } from 'react'

/** Centered card used by every account page (sign in, register, reset…). Mobile first. */
export function AccountCard({
  heading,
  intro,
  children,
  wide = false,
}: {
  heading: string
  intro?: string | null
  children: ReactNode
  wide?: boolean
}) {
  return (
    <section className="bg-cream px-4 py-10 sm:py-16">
      <div
        className={`mx-auto w-full ${wide ? 'max-w-3xl' : 'max-w-md'} rounded-2xl bg-surface p-6 shadow-(--shadow-card) sm:p-8`}
      >
        <h1 className="font-heading text-2xl font-bold text-primary sm:text-3xl">{heading}</h1>
        {intro && <p className="mt-2 text-sm text-ink-muted sm:text-base">{intro}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </section>
  )
}
