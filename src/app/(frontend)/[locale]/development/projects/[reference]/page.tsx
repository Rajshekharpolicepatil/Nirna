import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { developmentTexts, formatRupees, getProject } from '@/components/development/data'
import { projectSpending } from '@/components/development/finance'
import { meetingTexts, resolutionsForProject } from '@/components/development/meetings'
import { ProgressBar, ProjectStatusBadge } from '@/components/development/ProjectStatusBadge'
import { formatDate } from '@/blocks/shared'
import { RichText } from '@/components/RichText'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { PageBanner } from '@/components/shared/PageBanner'
import { ShareBar } from '@/components/shared/ShareBar'
import { shareTexts } from '@/components/shared/shareLabels'
import { statusKey } from '@/globals/DevelopmentTexts'
import { isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/getDictionary'
import { formatMeetingTime, meetingPath } from '@/lib/development/meetings'
import { projectPath, projectsPath } from '@/lib/development/paths'
import { projectReference } from '@/lib/development/projects'
import { titledLocalesOf } from '@/seo/availability'
import { routeMeta } from '@/seo/metadata'
import { absoluteUrl } from '@/utilities/siteUrl'
import { resolveImage } from '@/utilities/media'

type RichValue = Parameters<typeof RichText>[0]['data']

export async function generateMetadata({ params }: PageProps<'/[locale]/development/projects/[reference]'>): Promise<Metadata> {
  const { locale, reference } = await params
  if (!isLocale(locale)) return {}
  const found = await getProject(reference, locale)
  if (!found) return {}
  const { project } = found
  // Language links only to the languages the project has a title in; untitled here: not indexed.
  const available = await titledLocalesOf('development-projects', project.id)
  return routeMeta({
    locale,
    pathFor: (l) => projectPath(l, reference),
    title: project.title,
    description: project.summary,
    availableLocales: available,
    noindex: !available.includes(locale),
  })
}

/**
 * One published development project (Phase 3, Stage 3.2): facts, money, progress, public updates
 * and public documents. Internal fields are never read (public access); documents are downloaded
 * through Payload's access-checked file route.
 */
export default async function ProjectPage({ params }: PageProps<'/[locale]/development/projects/[reference]'>) {
  const { locale, reference } = await params
  if (!isLocale(locale)) notFound()
  const [found, texts, share] = await Promise.all([getProject(reference, locale), developmentTexts(locale), shareTexts(locale)])
  if (!found) notFound()
  const { project, updates, documents } = found
  const [spent, decisions, mt] = await Promise.all([projectSpending(project.id), resolutionsForProject(project.id, locale), meetingTexts(locale)])
  const decisionWords = (mt.decisions ?? {}) as Record<string, string | null | undefined>
  const f = texts.finance ?? {}
  const p = texts.projects ?? {}
  const statuses = (texts.statuses ?? {}) as Record<string, string | null | undefined>
  const categories = (texts.categories ?? {}) as Record<string, string | null | undefined>
  const t = getDictionary(locale)
  const day = (iso?: string | null) => (iso ? formatDate(iso, locale) : null)
  const named = (v: unknown, key: 'name' | 'label') => (typeof v === 'object' && v ? ((v as Record<string, unknown>)[key] as string | undefined) : undefined)
  const sources = (project.fundingSources ?? []).filter((s) => typeof s === 'object' && s) as { id: number; name?: string | null; verified?: boolean | null }[]

  const facts: [string | null | undefined, string | null | undefined][] = [
    [p.referenceLabel, projectReference(project.id, project.createdAt)],
    [p.categoryLabel, categories[project.category] || project.category],
    [p.yearLabel, named(project.financialYear, 'label')],
    [p.departmentLabel, named(project.assignedDepartment, 'name')],
    [p.agencyLabel, project.implementingAgency],
    [p.locationLabel, project.locationText],
    [p.wardLabel, project.ward],
    [p.startLabel, day(project.startDate)],
    [p.expectedLabel, day(project.expectedCompletionDate)],
    [p.completedLabel, day(project.actualCompletionDate)],
  ]
  const money: [string | null | undefined, string | null][] = [
    [p.estimatedCostLabel, formatRupees(project.estimatedCostPaise, locale)],
    [p.approvedBudgetLabel, formatRupees(project.approvedBudgetPaise, locale)],
    // Stage 3.3: the sum of this project's APPROVED expenditure (minus reversals).
    ...(spent !== null ? ([[f.projectSpentLabel, formatRupees(spent, locale)]] as [string | null | undefined, string | null][]) : []),
  ]
  const cover = resolveImage(project.coverImage, 'hero')

  return (
    <>
      <PageBanner
        title={project.title}
        subtitle={project.summary}
        image={cover}
        locale={locale}
        t={t}
        crumbs={[{ label: p.heading ?? '', href: projectsPath(locale) }, { label: project.title }]}
      />
      <Container className="grid gap-8 py-8 sm:py-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-wrap items-center gap-3">
            <ProjectStatusBadge status={project.status} label={statuses[statusKey(project.status)] || project.status} />
            <div className="min-w-48 flex-1">
              <ProgressBar value={project.progressPercent ?? 0} label={p.progressLabel ?? ''} />
            </div>
          </div>

          {project.description && <RichText data={project.description as RichValue} locale={locale} enableGutter={false} />}

          <section aria-labelledby="updates">
            <h2 id="updates" className="font-heading text-2xl font-bold text-primary">
              {p.updatesHeading}
            </h2>
            {updates.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">{p.noUpdates}</p>
            ) : (
              <ol className="mt-4 flex flex-col gap-5 border-s-2 border-primary/30 ps-5">
                {updates.map((u) => (
                  <li key={u.id} className="relative">
                    <span aria-hidden className="absolute -start-[1.6rem] top-1.5 size-3 rounded-full bg-primary" />
                    <p className="text-xs font-semibold text-ink-muted">
                      {day(u.date)}
                      {u.progressPercent != null && <span className="ms-2">· {u.progressPercent}%</span>}
                    </p>
                    <h3 className="mt-1 font-semibold text-ink">{u.title}</h3>
                    {u.text && <p className="mt-1 whitespace-pre-line text-sm text-ink">{u.text}</p>}
                    {(u.photos ?? []).length > 0 && (
                      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {(u.photos ?? []).map((m) => {
                          const img = resolveImage(m as never, 'card')
                          return img ? (
                            <li key={img.src} className="relative aspect-[4/3] overflow-hidden rounded-lg bg-primary-soft">
                              <Image src={img.src} alt={img.alt} fill sizes="(min-width: 640px) 20vw, 45vw" className="object-cover" />
                            </li>
                          ) : null
                        })}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Stage 3.4: resolutions of meetings (with approved minutes) that name this project. */}
          {decisions.length > 0 && (
            <section aria-labelledby="meeting-decisions">
              <h2 id="meeting-decisions" className="font-heading text-2xl font-bold text-primary">
                {mt.projectPage?.resolutionsHeading}
              </h2>
              <ul className="mt-4 flex flex-col gap-3">
                {decisions.map((r) => (
                  <li key={r.id} className="rounded-2xl border border-border bg-surface p-4 text-sm">
                    <p className="font-semibold text-ink">
                      {r.number && <span className="me-2 text-ink-muted">{r.number}</span>}
                      {r.title}
                      <span className="ms-2 text-xs text-ink-muted">({decisionWords[r.decision] || r.decision})</span>
                    </p>
                    <Link href={meetingPath(locale, r.meeting!.slug)} className="mt-1 inline-block text-primary hover:underline">
                      {r.meeting!.title} · {formatMeetingTime(r.meeting!.startsAt, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-5">
          <dl className="grid gap-3 rounded-2xl bg-surface p-5 text-sm shadow-(--shadow-card)">
            {facts.map(([label, value]) => (
              <div key={label ?? ''}>
                <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
                <dd className={value ? 'text-ink' : 'text-ink-muted italic'}>{value || p.notSet}</dd>
              </div>
            ))}
          </dl>

          <div className="rounded-2xl bg-surface p-5 text-sm shadow-(--shadow-card)">
            <dl className="grid gap-3">
              {money.map(([label, value]) => (
                <div key={label ?? ''}>
                  <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
                  <dd className={value ? 'text-lg font-bold text-ink' : 'text-ink-muted italic'}>{value || p.notSet}</dd>
                </div>
              ))}
              <div>
                <dt className="text-xs font-semibold text-ink-muted">{p.fundingLabel}</dt>
                <dd className="text-ink">
                  {sources.length
                    ? sources.map((s) => (
                        <span key={s.id} className="block">
                          {s.name}
                          {s.verified && <span className="ms-1 text-xs text-primary">({p.verifiedSource})</span>}
                        </span>
                      ))
                    : <span className="text-ink-muted italic">{p.notSet}</span>}
                </dd>
              </div>
            </dl>
            {p.figuresNote && <p className="mt-4 text-xs text-ink-muted">{p.figuresNote}</p>}
            {f.heading && (
              <Link href={`/${locale}/development/finance`} className="mt-2 inline-block text-xs font-semibold text-primary hover:underline">
                {f.heading} →
              </Link>
            )}
          </div>

          {documents.length > 0 && (
            <section aria-labelledby="documents" className="rounded-2xl bg-surface p-5 shadow-(--shadow-card)">
              <h2 id="documents" className="font-heading text-lg font-bold text-primary">
                {p.documentsHeading}
              </h2>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {documents.map((d) =>
                  d.url ? (
                    <li key={d.id}>
                      <a href={d.url} className="inline-flex items-center gap-2 font-semibold text-primary hover:underline" download>
                        <Icon name="arrowRight" className="size-4 rotate-90" />
                        {d.title}
                        <span className="sr-only"> — {p.download}</span>
                      </a>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          )}

          <ShareBar
            url={absoluteUrl(projectPath(locale, reference))}
            title={project.title}
            detail={project.reference}
            siteName={share.siteName}
            labels={share.labels}
          />
          <Link href={projectsPath(locale)} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            ← {p.backToList}
          </Link>
        </aside>
      </Container>
    </>
  )
}
