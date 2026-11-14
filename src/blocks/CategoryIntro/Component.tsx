import { CategoryIcon } from '@/components/places/CategoryIcon'
import { ButtonLink } from '@/components/shared/ButtonLink'
import { Container } from '@/components/shared/Container'
import type { CategoryIntroBlock as CategoryIntroBlockProps } from '@/payload-types'
import { getVillageProfile } from '@/utilities/queries'

import { type BlockContext, numberFormat, toCTA } from '../shared'

export async function CategoryIntroBlockComponent({
  block,
  locale,
}: { block: CategoryIntroBlockProps } & BlockContext) {
  const cta = toCTA(block.cta, locale)
  const needsProfile = block.stats?.some((s) => s.figure)
  const profile = needsProfile ? await getVillageProfile(locale) : null
  const approx = profile?.countsAreApproximate !== false
  const stats = (block.stats ?? [])
    .map((s) => {
      const n = s.figure && profile ? profile[s.figure] : null
      if (n == null) return s
      const style = approx ? (s.figureStyle ?? 'approx') : 'exact'
      const prefix = style === 'approx' ? '≈ ' : style === 'moreThan' ? '> ' : ''
      return { ...s, value: `${prefix}${numberFormat.format(n)}` }
    })
    .filter((s) => s.value || s.label)
  const headingId = `intro-${block.id ?? 'x'}`

  return (
    <section aria-labelledby={block.heading ? headingId : undefined} className="relative overflow-hidden py-10 sm:py-12">
      <Leaves />
      <Container
        className={`relative grid items-center gap-8 ${stats.length ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:gap-10' : ''}`}
      >
        <div className={stats.length ? '' : 'max-w-3xl'}>
          {block.heading && (
            <h2 id={headingId} className="font-heading text-3xl font-bold text-primary sm:text-4xl">
              {block.heading}
            </h2>
          )}
          {block.text && (
            <p className="mt-3 text-base leading-relaxed text-ink sm:text-lg">{block.text}</p>
          )}
          {cta && (
            <div className="mt-5">
              <ButtonLink href={cta.href} newTab={cta.newTab}>
                {cta.label}
              </ButtonLink>
            </div>
          )}
        </div>

        {stats.length > 0 && (
          <dl
            className={`grid grid-cols-2 gap-y-6 rounded-2xl bg-primary-soft px-4 py-6 shadow-(--shadow-card) sm:px-6 ${
              stats.length >= 4 ? 'md:grid-cols-4' : stats.length === 3 ? 'md:grid-cols-3' : ''
            } md:divide-x md:divide-primary/15`}
          >
            {stats.map((s) => (
              // Term (label) first in the markup, as <dl> requires; `order` shows the value above
              // it. A value without a label becomes the term itself.
              <div
                key={s.id ?? `${s.label}-${s.value}`}
                className="flex flex-col items-center px-3 text-center"
              >
                <CategoryIcon name={s.icon} className="order-1 size-9 text-primary" />
                {s.label ? (
                  <>
                    <dt
                      className={
                        s.value
                          ? 'order-3 text-sm text-ink-muted'
                          : 'order-3 mt-2 font-heading text-base font-bold text-primary'
                      }
                    >
                      {s.label}
                    </dt>
                    {s.value && (
                      <dd className="order-2 mt-2 font-heading text-2xl leading-tight font-bold text-ink">
                        {s.value}
                      </dd>
                    )}
                  </>
                ) : (
                  <dt className="order-2 mt-2 font-heading text-2xl leading-tight font-bold text-ink">
                    {s.value}
                  </dt>
                )}
                {s.sublabel && <dd className="order-4 text-xs text-ink-muted">{s.sublabel}</dd>}
              </div>
            ))}
          </dl>
        )}
      </Container>
    </section>
  )
}

/** Faint leaf sprig at the left edge, as in the designs. */
function Leaves() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 200"
      className="pointer-events-none absolute top-6 -left-6 hidden h-44 w-auto text-leaf opacity-20 lg:block"
      fill="currentColor"
    >
      <path d="M60 195 C58 140 64 80 95 15" fill="none" stroke="currentColor" strokeWidth="3" />
      <ellipse cx="78" cy="55" rx="26" ry="10" transform="rotate(-35 78 55)" />
      <ellipse cx="66" cy="100" rx="26" ry="10" transform="rotate(30 66 100)" />
      <ellipse cx="62" cy="145" rx="26" ry="10" transform="rotate(-30 62 145)" />
    </svg>
  )
}
