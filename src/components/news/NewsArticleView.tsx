import Link from 'next/link'

import { portalLabels } from '@/blocks/NewsPortal/labels'
import { formatDate, otherLocale } from '@/blocks/shared'
import { JsonLd } from '@/components/JsonLd'
import { RichText } from '@/components/RichText'
import { Container } from '@/components/shared/Container'
import { Icon } from '@/components/shared/Icon'
import { PosterViewer } from '@/components/shared/PosterViewer'
import { ShareBar } from '@/components/shared/ShareBar'
import type { Locale } from '@/i18n/config'
import type { Dictionary } from '@/i18n/dictionaries/en'
import type { News, NewsPortalBlock } from '@/payload-types'
import { breadcrumbLd, newsArticleLd } from '@/seo/jsonLd'
import { richTextToPlain } from '@/seo/documents'
import { pictureFileName, resolveImage } from '@/utilities/media'
import { docPath } from '@/utilities/routes'
import { absoluteUrl } from '@/utilities/siteUrl'

import { NewsArticleCard } from './NewsArticleCard'

const EXTERNAL = new Set(['external_api', 'official_rss'])
type RichValue = Parameters<typeof RichText>[0]['data']

/**
 * One article. NIRNA articles show their byline, photo and full text; external articles show
 * only what the source permits (headline, permitted summary), the publisher, and a prominent
 * link to the original — never presented as NIRNA reporting.
 */
export function NewsArticleView({
  doc,
  related,
  portal,
  siteName,
  newsTitle,
  locale,
  t,
}: {
  doc: News
  related: News[]
  portal?: NewsPortalBlock
  siteName: string
  newsTitle: string
  locale: Locale
  t: Dictionary
}) {
  const a = portal?.article ?? {}
  const labels = portal
    ? portalLabels(portal)
    : { category: {}, location: {} as Record<string, string> }
  const external = EXTERNAL.has(doc.newsOrigin)
  const image = external ? undefined : resolveImage(doc.featuredImage)
  const path = docPath('news', doc.slug, locale)
  const url = absoluteUrl(path)
  const hasBody = !external || doc.sourcePermissionStatus === 'full'
  const body = hasBody && richTextToPlain(doc.content) ? doc.content : null
  const locationLabel = (labels.location as Record<string, string>)[doc.coverageLocation]

  return (
    <article className="py-8 sm:py-12">
      <JsonLd
        nodes={[
          breadcrumbLd([
            { name: siteName, path: `/${locale}` },
            { name: newsTitle, path: `/${locale}/news` },
            { name: doc.title ?? '', path },
          ]),
          // Structured data only for NIRNA's own reporting (not for other publishers' items).
          external ? null : newsArticleLd(doc, locale, siteName),
        ]}
      />
      <Container className="max-w-3xl">
        <nav aria-label={t.breadcrumb.label}>
          <ol className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <li>
              <Link href={`/${locale}`} className="inline-flex hover:text-primary">
                <Icon name="home" className="size-4" title={t.breadcrumb.home} />
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link href={`/${locale}/news`} className="hover:text-primary hover:underline">
                {newsTitle}
              </Link>
            </li>
            {locationLabel && (
              <>
                <li aria-hidden>/</li>
                <li>
                  <Link
                    href={`/${locale}/news/${doc.coverageLocation}`}
                    className="hover:text-primary hover:underline"
                  >
                    {locationLabel}
                  </Link>
                </li>
              </>
            )}
          </ol>
        </nav>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={`rounded-full px-3 py-1 ${external ? 'bg-[#e8eefc] text-[#1e3a8a]' : 'bg-primary-soft text-primary'}`}
          >
            {external ? portal?.externalBadge : portal?.nirnaBadge}
          </span>
          {(labels.category as Record<string, string>)[doc.category] && (
            <span className="rounded-full bg-surface-muted px-3 py-1 text-ink">
              {(labels.category as Record<string, string>)[doc.category]}
            </span>
          )}
        </div>

        <h1 className="mt-3 font-heading text-3xl leading-tight font-bold text-ink sm:text-4xl">
          {doc.title}
        </h1>

        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
          {doc.publishedAt && (
            <span>
              {a.publishedLabel}{' '}
              <time dateTime={doc.publishedAt}>{formatDate(doc.publishedAt, locale)}</time>
            </span>
          )}
          {!external && doc.authorName && (
            <span>
              {a.byLabel} <strong className="text-ink">{doc.authorName}</strong>
            </span>
          )}
          {external && doc.sourceName && (
            <span>
              {a.sourceLabel}: <strong className="text-ink">{doc.sourceName}</strong>
            </span>
          )}
        </p>

        {image && (
          <figure className="mt-6">
            <PosterViewer
              image={image}
              fileName={pictureFileName(doc.slug, doc.featuredImage)}
              labels={{
                view: a.viewPictureLabel ?? '',
                download: a.downloadLabel ?? '',
                close: a.closeLabel ?? '',
                illustrative: t.placeholder.illustrative,
              }}
              priority
              sizes="(min-width: 768px) 768px, 100vw"
              className={image.width && image.height ? 'rounded-2xl' : 'aspect-[16/9] rounded-2xl'}
            />
            {(doc.imageCaption || doc.imageCredit) && (
              <figcaption className="mt-2 text-sm text-ink-muted">
                {doc.imageCaption}
                {doc.imageCredit && (
                  <span className="block text-xs">
                    {a.imageCreditLabel} {doc.imageCredit}
                  </span>
                )}
              </figcaption>
            )}
          </figure>
        )}

        {doc.summary && (
          <p className="mt-6 text-lg leading-relaxed font-medium text-ink">{doc.summary}</p>
        )}
        {body && (
          <div className="mt-6">
            <RichText data={body as RichValue} locale={locale} enableGutter={false} />
          </div>
        )}

        {external && (
          <aside className="mt-8 rounded-2xl border border-[#c7d4f5] bg-[#f3f6fd] p-5">
            {a.externalNote && (
              <p className="text-sm text-ink">
                {a.externalNote.replace('{source}', doc.sourceName ?? '')}
              </p>
            )}
            {doc.sourceAttribution && (
              <p className="mt-2 text-xs text-ink-muted">{doc.sourceAttribution}</p>
            )}
            {doc.originalPublishedAt && (
              <p className="mt-1 text-xs text-ink-muted">
                {a.originalPublishedLabel} {formatDate(doc.originalPublishedAt, locale)}
              </p>
            )}
            {doc.originalArticleUrl && (
              <a
                href={doc.originalArticleUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                {a.readOriginalLabel} — {doc.sourceName}
                <Icon name="arrowRight" className="size-4" />
              </a>
            )}
          </aside>
        )}

        <div className="mt-8 max-w-md border-t border-border pt-6">
          <ShareBar
            url={url}
            title={doc.title ?? ''}
            detail={doc.publishedAt ? formatDate(doc.publishedAt, locale) : null}
            siteName={siteName}
            labels={{
              share: a.shareLabel ?? '',
              copy: a.copyLinkLabel ?? '',
              copied: a.copiedLabel ?? '',
              whatsapp: a.whatsappLabel ?? '',
            }}
          />
        </div>

        <p className="mt-6">
          <Link
            href={`/${locale}/news`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            <Icon name="arrowRight" className="size-4 rotate-180" />
            {a.backLabel}
          </Link>
        </p>
      </Container>

      {related.length > 0 && (
        <section aria-labelledby="related-news" className="mt-12 bg-surface-muted py-10">
          <Container>
            <h2 id="related-news" className="font-heading text-2xl font-bold text-primary">
              {a.relatedHeading}
            </h2>
            <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => {
                const ext = EXTERNAL.has(r.newsOrigin)
                return (
                  <li key={r.id}>
                    <NewsArticleCard
                      item={{
                        href: docPath('news', r.slug, locale),
                        title: r.title ?? '',
                        summary: r.summary,
                        category: (labels.category as Record<string, string>)[r.category],
                        location: (labels.location as Record<string, string>)[r.coverageLocation],
                        date: r.publishedAt ? formatDate(r.publishedAt, locale) : undefined,
                        dateTime: r.publishedAt ?? undefined,
                        image: ext ? undefined : resolveImage(r.featuredImage),
                        external: ext,
                        sourceName: ext ? r.sourceName : undefined,
                      }}
                      badges={{
                        nirna: portal?.nirnaBadge ?? '',
                        external: portal?.externalBadge ?? '',
                      }}
                      placeholder={{
                        label: t.placeholder.photo,
                        illustrative: t.placeholder.illustrative,
                        alt: t.placeholder.photoAlt(r.title ?? ''),
                      }}
                    />
                  </li>
                )
              })}
            </ul>
          </Container>
        </section>
      )}
    </article>
  )
}

/** Shown when the article exists only in the other language: a clear message, not empty content. */
export function NewsUnavailable({
  portal,
  otherTitle,
  otherHref,
  locale,
}: {
  portal?: NewsPortalBlock
  otherTitle: string
  otherHref: string
  locale: Locale
}) {
  const a = portal?.article ?? {}
  const other = otherLocale(locale)
  return (
    <Container className="max-w-2xl py-16 text-center">
      <h1 className="font-heading text-3xl font-bold text-primary">{a.unavailableTitle}</h1>
      {a.unavailableText && <p className="mt-3 text-ink-muted">{a.unavailableText}</p>}
      <p lang={other === 'kn' ? 'kn-IN' : 'en-IN'} className="mt-6 font-heading text-xl text-ink">
        {otherTitle}
      </p>
      <Link
        href={otherHref}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary-hover"
      >
        {a.readInOtherLabel}
        <Icon name="arrowRight" className="size-4" />
      </Link>
    </Container>
  )
}
