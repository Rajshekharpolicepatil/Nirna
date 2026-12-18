import type { Payload, PayloadRequest } from 'payload'

import type { Locale } from '../i18n/config'

import {
  ACCOUNT_EMAIL_GROUPS,
  ACCOUNT_PAGE_GROUPS,
  DASHBOARD_GROUPS,
} from '../globals/AccountTexts'

import {
  RESIDENT_COMPLAINTS_GROUPS,
  RESIDENT_SERVICES_GROUPS,
} from '../globals/ResidentServicesTexts'

import { accountTextsEn, accountTextsKn, accountTextsReplaced } from './accountTexts'
import {
  residentComplaintsTextsEn,
  residentComplaintsTextsKn,
  residentHistoryTextsEn,
  residentHistoryTextsKn,
  residentServicesNoticesEn,
  residentServicesNoticesKn,
  residentServicesTextsEn,
  residentServicesTextsKn,
} from './residentServicesTexts'
import { DEVELOPMENT_TEXT_GROUP_KEYS } from '@/globals/DevelopmentTexts'
import { developmentTextsEn, developmentTextsKn } from './developmentTexts'
import { MEETING_TEXT_GROUP_KEYS } from '@/globals/MeetingTexts'
import { meetingTextsEn, meetingTextsKn } from './meetingTexts'
import { ANNOUNCEMENT_TEXT_GROUP_KEYS } from '@/globals/AnnouncementTexts'
import { announcementTextsEn, announcementTextsKn } from './announcementTexts'
import { DASHBOARD_TEXT_GROUP_KEYS } from '@/globals/DashboardTexts'
import { dashboardTextsEn, dashboardTextsKn } from './dashboardTexts'
import * as content from './content'
import { correctionsTexts } from './correctionsTexts'
import { installAppTexts } from './installAppTexts'
import { ensureContentViews } from '@/lib/content/views'
import { applyImportantContacts } from './updates/importantContacts'
import { applyVillageCalendar } from './updates/villageCalendar'
import { applyVillageUpdates } from './updates/villageUpdates'

type Link = { url: string; label: content.L }

/** A `link()` field value for one locale. */
const linkValue = (link: Link, locale: Locale) => ({
  type: 'custom' as const,
  url: link.url,
  newTab: false,
  label: link.label[locale],
})

/** `{ heading: { kn, en } }` → `{ heading: '…' }` for one locale. */
const pick = (obj: Partial<Record<string, content.L>> | undefined, locale: Locale) =>
  Object.fromEntries(
    Object.entries(obj ?? {}).flatMap(([k, v]) => (v ? [[k, v[locale]]] : [])),
  ) as Record<string, string>

/**
 * Copy array/block row ids from the Kannada result onto the English data, by position, so
 * the English update fills in the same rows instead of replacing them.
 */
function withIds<T>(data: T, saved: unknown): T {
  if (Array.isArray(data) && Array.isArray(saved)) {
    return data.map((item, i) => withIds(item, saved[i])) as T
  }
  if (data && typeof data === 'object' && saved && typeof saved === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(data)) {
      out[key] = withIds(value, (saved as Record<string, unknown>)[key])
    }
    const id = (saved as { id?: unknown }).id
    if (id !== undefined && !Array.isArray(data) && 'blockType' in data) out.id = id
    if (id !== undefined && !('blockType' in data) && typeof id === 'string') out.id = id
    return out as T
  }
  return data
}

type Options = {
  /** Overwrite existing site settings, header, footer and homepage. Never touches other data. */
  force?: boolean
  log?: (message: string) => void
  req?: Partial<PayloadRequest>
}

/**
 * Fill an EMPTY database with the approved initial content. Safe to run repeatedly:
 * anything that already exists is left untouched (unless `force` for the website globals/home).
 */
export async function seedInitialContent(
  payload: Payload,
  { force = false, log = console.log }: Options = {},
) {
  const context = { disableRevalidate: true }
  const locales: Locale[] = ['kn', 'en']

  // --- Site Settings ---------------------------------------------------------------------
  const settings = await payload.findGlobal({ slug: 'site-settings', locale: 'kn' })
  if (force || !settings.siteName) {
    for (const locale of locales) {
      await payload.updateGlobal({
        slug: 'site-settings',
        locale,
        context,
        data: {
          siteName: content.siteSettings.siteName[locale],
          siteDescription: content.siteSettings.siteDescription[locale],
          logoTitle: content.siteSettings.logoTitle,
          logoSubtitle: content.siteSettings.logoSubtitle[locale],
        },
      })
    }
    log('✓ Site Settings')
  } else log('• Site Settings already filled — skipped')

  // Site Settings › Install as app and › Corrections notice: words filled while empty (edits are kept).
  for (const [tab, texts, name] of [
    ['installApp', installAppTexts, 'Install as app'],
    ['corrections', correctionsTexts, 'Corrections notice'],
  ] as const) {
    let filled = 0
    for (const locale of locales) {
      const current = await payload.findGlobal({ slug: 'site-settings', locale, depth: 0 })
      const words = current[tab] ?? {}
      const missing = Object.entries(texts[locale]).filter(
        ([key]) => !(words as Record<string, unknown>)[key],
      )
      if (!missing.length) continue
      await payload.updateGlobal({
        slug: 'site-settings',
        locale,
        context,
        data: { [tab]: { ...words, ...Object.fromEntries(missing) } },
      })
      filled += missing.length
    }
    log(filled ? `✓ ${name} words (${filled})` : `• ${name} words already filled — skipped`)
  }

  // --- Header ----------------------------------------------------------------------------
  const header = await payload.findGlobal({ slug: 'header', locale: 'kn' })
  if (force || !header.navItems?.length) {
    const rows = (locale: Locale) =>
      content.navItems.map((link) => ({ link: linkValue(link, locale) }))
    const kn = await payload.updateGlobal({
      slug: 'header',
      locale: 'kn',
      context,
      data: { navItems: rows('kn') },
    })
    await payload.updateGlobal({
      slug: 'header',
      locale: 'en',
      context,
      data: { navItems: withIds(rows('en'), kn.navItems) },
    })
    log('✓ Header menu')
  } else log('• Header menu already filled — skipped')
  await seedNavChildren(payload, context, log)

  // Header → "Resident sign-in button": labels filled while empty (edits are kept).
  {
    const filled: string[] = []
    for (const locale of locales) {
      const current = await payload.findGlobal({
        slug: 'header',
        locale,
        fallbackLocale: false,
        depth: 0,
      })
      const labels = content.headerAccount[locale]
      const missing = Object.fromEntries(
        Object.entries(labels).filter(([key]) => !current.account?.[key as keyof typeof labels]),
      )
      if (!Object.keys(missing).length) continue
      await payload.updateGlobal({
        slug: 'header',
        locale,
        context,
        data: { account: { ...current.account, ...missing } },
      })
      filled.push(locale)
    }
    log(
      filled.length
        ? `✓ Header sign-in button labels (${filled.join(', ')})`
        : '• Header sign-in button labels already filled — skipped',
    )
  }

  // --- Footer ----------------------------------------------------------------------------
  const footer = await payload.findGlobal({ slug: 'footer', locale: 'kn' })
  if (force || !footer.columns?.length) {
    const data = (locale: Locale) => ({
      columns: content.footer.columns.map((col) => ({
        title: col.title[locale],
        links: col.links.map((link) => ({ link: linkValue(link, locale) })),
      })),
      disclaimer: content.footer.disclaimer[locale],
      copyright: content.footer.copyright[locale],
    })
    const kn = await payload.updateGlobal({
      slug: 'footer',
      locale: 'kn',
      context,
      data: data('kn'),
    })
    const en = data('en')
    await payload.updateGlobal({
      slug: 'footer',
      locale: 'en',
      context,
      data: { ...en, columns: withIds(en.columns, kn.columns) },
    })
    log('✓ Footer')
  } else log('• Footer already filled — skipped')

  // --- Village Profile (owner-provided figures) -----------------------------------------
  const profile = await payload.findGlobal({ slug: 'village-profile', locale: 'kn' })
  if (!profile.name) {
    for (const locale of locales) {
      await payload.updateGlobal({
        slug: 'village-profile',
        locale,
        context,
        data: {
          ...pick(content.villageProfile.localized, locale),
          ...content.villageProfile.shared,
        },
      })
    }
    log('✓ Village Profile (owner-provided figures, marked as not verified census data)')
  } else log('• Village Profile already filled — skipped')

  // --- Account Texts (sign-in pages, Resident Dashboard, account emails) -----------------
  // Fills every text that is still empty (new texts arrive without overwriting edits), and swaps an
  // earlier starting text for its improved wording — only while it is unchanged.
  const filledGroups: string[] = []
  for (const [locale, data] of [
    ['en', accountTextsEn],
    ['kn', accountTextsKn],
  ] as const) {
    for (const [slug, groups] of [
      ['account-texts', [...ACCOUNT_PAGE_GROUPS, ...ACCOUNT_EMAIL_GROUPS]],
      ['resident-dashboard-texts', DASHBOARD_GROUPS],
    ] as const) {
      const current = (await payload.findGlobal({
        slug,
        locale,
        fallbackLocale: false,
      })) as unknown as Record<string, Record<string, unknown> | undefined>
      const update: Record<string, Record<string, string>> = {}
      for (const group of groups as readonly string[]) {
        for (const [key, text] of Object.entries(data[group] ?? {})) {
          const now = current[group]?.[key]
          const replaced = accountTextsReplaced[locale][group]?.[key] ?? []
          if (!now || (typeof now === 'string' && replaced.includes(now)))
            (update[group] ??= {})[key] = text
        }
      }
      if (Object.keys(update).length) {
        await payload.updateGlobal({ slug, locale, context, data: update as never })
        filledGroups.push(
          `${locale}: ${Object.entries(update)
            .map(([g, t]) => `${g} (${Object.keys(t).length})`)
            .join(', ')}`,
        )
      }
    }
  }
  log(
    filledGroups.length
      ? `✓ Account Texts (${filledGroups.join(' · ')})`
      : '• Account Texts already filled — skipped',
  )

  // --- Resident Services Texts (Phase 2): fill empty texts only --------------------------------------
  const filledServices: string[] = []
  for (const [slug, locale, data, groups] of [
    ['resident-services-texts', 'en', residentServicesTextsEn, RESIDENT_SERVICES_GROUPS],
    ['resident-services-texts', 'kn', residentServicesTextsKn, RESIDENT_SERVICES_GROUPS],
    ['resident-services-notices', 'en', residentServicesNoticesEn, ['notices', 'emails']],
    ['resident-services-notices', 'kn', residentServicesNoticesKn, ['notices', 'emails']],
    ['resident-complaints-texts', 'en', residentComplaintsTextsEn, RESIDENT_COMPLAINTS_GROUPS],
    ['resident-complaints-texts', 'kn', residentComplaintsTextsKn, RESIDENT_COMPLAINTS_GROUPS],
    ['resident-history-texts', 'en', residentHistoryTextsEn, ['history']],
    ['resident-history-texts', 'kn', residentHistoryTextsKn, ['history']],
    ['development-texts', 'en', developmentTextsEn, DEVELOPMENT_TEXT_GROUP_KEYS],
    ['development-texts', 'kn', developmentTextsKn, DEVELOPMENT_TEXT_GROUP_KEYS],
    ['meeting-texts', 'en', meetingTextsEn, MEETING_TEXT_GROUP_KEYS],
    ['meeting-texts', 'kn', meetingTextsKn, MEETING_TEXT_GROUP_KEYS],
    ['announcement-texts', 'en', announcementTextsEn, ANNOUNCEMENT_TEXT_GROUP_KEYS],
    ['announcement-texts', 'kn', announcementTextsKn, ANNOUNCEMENT_TEXT_GROUP_KEYS],
    ['dashboard-texts', 'en', dashboardTextsEn, DASHBOARD_TEXT_GROUP_KEYS],
    ['dashboard-texts', 'kn', dashboardTextsKn, DASHBOARD_TEXT_GROUP_KEYS],
  ] as const) {
    const current = (await payload.findGlobal({
      slug,
      locale,
      fallbackLocale: false,
    })) as unknown as Record<string, Record<string, unknown> | undefined>
    const update: Record<string, Record<string, string>> = {}
    for (const group of groups as readonly string[]) {
      for (const [key, text] of Object.entries(data[group] ?? {})) {
        if (!current[group]?.[key]) (update[group] ??= {})[key] = text
      }
    }
    if (Object.keys(update).length) {
      await payload.updateGlobal({ slug, locale, context, data: update as never })
      filledServices.push(
        `${slug} ${locale}: ${Object.values(update).reduce((n, t) => n + Object.keys(t).length, 0)}`,
      )
    }
  }
  log(
    filledServices.length
      ? `✓ Resident Services Texts (${filledServices.join(' · ')})`
      : '• Resident Services Texts already filled — skipped',
  )

  // --- Saved list views (Payload query presets), shared by the Super Admin ---------------------
  // Added per list only while that list has none, so a view the Super Admin deletes stays deleted.
  {
    const everyone = { constraint: 'everyone' as const }
    const cols = (names: string[]) => names.map((accessor) => ({ accessor, active: true }))
    type View = {
      title: string
      relatedCollection: 'users' | 'residents' | 'news' | 'resident-submissions'
      where: object
      columns: string[]
    }
    const subCols = ['reference', 'kind', 'title', 'status', 'createdAt', 'lastResponseAt']
    const status = (value: string) => ({ status: { equals: value } })
    const newsCols = [
      'title',
      'status',
      'newsOrigin',
      'coverageLocation',
      'category',
      'authorName',
      'publishedAt',
    ]
    const views: View[] = [
      {
        title: 'Panchayat Staff',
        relatedCollection: 'users',
        where: { role: { equals: 'staff' } },
        columns: ['name', 'email', 'accountStatus', 'accessExpiresAt', 'lastLoginAt'],
      },
      {
        title: 'News Reporters',
        relatedCollection: 'users',
        where: { role: { equals: 'reporter' } },
        columns: ['name', 'email', 'coverageLocation', 'accountStatus', 'lastLoginAt'],
      },
      {
        title: 'Invited (not yet accepted)',
        relatedCollection: 'users',
        where: { accountStatus: { equals: 'invited' } },
        columns: ['name', 'email', 'role', 'invitationSentAt'],
      },
      {
        title: 'Suspended, expired or deactivated',
        relatedCollection: 'users',
        where: { accountStatus: { in: ['suspended', 'expired', 'deactivated'] } },
        columns: ['name', 'email', 'role', 'accountStatus'],
      },
      {
        title: 'Pending verification',
        relatedCollection: 'residents',
        where: { accountStatus: { equals: 'pending-verification' } },
        columns: ['name', 'email', 'createdAt'],
      },
      {
        title: 'Deletion requested',
        relatedCollection: 'residents',
        where: { accountStatus: { equals: 'deletion-requested' } },
        columns: ['name', 'email', 'ward', 'updatedAt'],
      },
      {
        title: 'Suspended residents',
        relatedCollection: 'residents',
        where: { accountStatus: { equals: 'suspended' } },
        columns: ['name', 'email', 'ward', 'accountStatus'],
      },
      { title: 'All news', relatedCollection: 'news', where: {}, columns: newsCols },
      {
        title: 'Reporter & NIRNA news',
        relatedCollection: 'news',
        where: { newsOrigin: { in: ['reporter', 'admin'] } },
        columns: newsCols,
      },
      {
        title: 'External news',
        relatedCollection: 'news',
        where: { newsOrigin: { in: ['external_api', 'official_rss'] } },
        columns: ['title', 'status', 'sourceName', 'coverageLocation', 'category', 'publishedAt'],
      },
      {
        title: 'Pending review',
        relatedCollection: 'news',
        where: { status: { equals: 'pending-review' } },
        columns: [
          'title',
          'sourceName',
          'newsOrigin',
          'coverageLocation',
          'category',
          'importedAt',
        ],
      },
      {
        title: 'Published',
        relatedCollection: 'news',
        where: { status: { equals: 'published' } },
        columns: newsCols,
      },
      {
        title: 'Drafts',
        relatedCollection: 'news',
        where: { status: { equals: 'draft' } },
        columns: newsCols,
      },
      {
        title: 'Unpublished',
        relatedCollection: 'news',
        where: { status: { equals: 'unpublished' } },
        columns: newsCols,
      },
      // Resident Services (Phase 2)
      {
        title: 'All submissions',
        relatedCollection: 'resident-submissions',
        where: {},
        columns: subCols,
      },
      {
        title: 'New',
        relatedCollection: 'resident-submissions',
        where: status('submitted'),
        columns: subCols,
      },
      {
        title: 'Under review',
        relatedCollection: 'resident-submissions',
        where: status('under_review'),
        columns: subCols,
      },
      {
        title: 'Needs information',
        relatedCollection: 'resident-submissions',
        where: status('needs_information'),
        columns: subCols,
      },
      {
        title: 'Assigned',
        relatedCollection: 'resident-submissions',
        where: status('assigned'),
        columns: [...subCols, 'assignedDepartment', 'assignedTo'],
      },
      {
        title: 'In progress',
        relatedCollection: 'resident-submissions',
        where: status('in_progress'),
        columns: [...subCols, 'assignedDepartment'],
      },
      {
        title: 'Resolved / responded',
        relatedCollection: 'resident-submissions',
        where: status('resolved'),
        columns: subCols,
      },
      {
        title: 'Closed',
        relatedCollection: 'resident-submissions',
        where: status('closed'),
        columns: subCols,
      },
      {
        title: 'Rejected',
        relatedCollection: 'resident-submissions',
        where: status('rejected'),
        columns: subCols,
      },
      {
        title: 'Withdrawn',
        relatedCollection: 'resident-submissions',
        where: status('withdrawn'),
        columns: subCols,
      },
      {
        title: 'Overdue complaints',
        relatedCollection: 'resident-submissions',
        where: { overdue: { equals: true } },
        columns: [
          'reference',
          'title',
          'status',
          'priority',
          'assignedDepartment',
          'responseDueAt',
          'resolutionDueAt',
        ],
      },
    ]
    const added: string[] = []
    for (const list of ['users', 'residents', 'news', 'resident-submissions'] as const) {
      const existing = await payload.count({
        collection: 'payload-query-presets',
        where: { relatedCollection: { equals: list } },
      })
      if (existing.totalDocs > 0) continue
      const forList = views.filter((v) => v.relatedCollection === list)
      for (const v of forList) {
        await payload.create({
          collection: 'payload-query-presets',
          data: {
            title: v.title,
            relatedCollection: v.relatedCollection,
            isShared: true,
            // Everyone who can open that list may use the view; only the Super Admin may change it
            // (queryPresets.access in payload.config).
            access: { read: everyone, update: everyone, delete: everyone },
            where: Object.keys(v.where).length ? { or: [{ and: [v.where] }] } : {},
            columns: cols(v.columns),
          },
          overrideAccess: true,
          context,
        })
      }
      added.push(`${forList.length} ${list}`)
    }
    // Content Management (User Management milestone): Pending review, Drafts, Changes requested…
    const contentViews = await ensureContentViews(payload)
    if (contentViews) added.push(`${contentViews} content-index`)
    log(
      added.length
        ? `✓ Saved views (${added.join(' · ')})`
        : '• Saved views already exist — skipped',
    )
  }

  // --- External news sources (disabled until the Super Admin enables them) ----------------
  const existingSources = await payload.count({ collection: 'news-sources' })
  if (existingSources.totalDocs === 0) {
    for (const source of content.newsSources) {
      await payload.create({ collection: 'news-sources', context, data: source })
    }
    log(`✓ ${content.newsSources.length} news sources (disabled)`)
  } else log('• News sources already exist — skipped')

  // --- Complaint categories ---------------------------------------------------------------
  const categories = await payload.count({ collection: 'complaint-categories' })
  if (categories.totalDocs === 0) {
    for (const [i, name] of content.complaintCategories.entries()) {
      const created = await payload.create({
        collection: 'complaint-categories',
        locale: 'kn',
        context,
        data: { name: name.kn, status: 'active', sortOrder: (i + 1) * 10, usedFor: ['complaint'] },
      })
      await payload.update({
        collection: 'complaint-categories',
        id: created.id,
        locale: 'en',
        context,
        data: { name: name.en },
      })
    }
    log(`✓ ${content.complaintCategories.length} complaint categories`)
  } else log('• Complaint categories already exist — skipped')

  // --- Pages (homepage, About, Village Map, Places) ------------------------------------------------
  for (const page of [
    content.homePage,
    content.aboutPage,
    content.mapPage,
    content.placesPage,
    content.templesPage,
    content.educationPage,
    content.healthcarePage,
    content.facilitiesPage,
    content.newsPage,
    content.developmentPage,
    content.servicesPage,
  ]) {
    await seedPage(payload, page, { force: force && page.slug === 'home', context, log })
  }
  await addResidentServicesToHome(payload, context, log)
  // December 2026: Village Updates names, Our Achievers page and menu, homepage Village Pride.
  await applyVillageUpdates(payload, { log })
  // December 2026: Important phone numbers page, homepage box, menu / footer links, helpline drafts.
  await applyImportantContacts(payload, { log })
  await applyVillageCalendar(payload, { log })
}

/**
 * An existing home page gets the "Resident services" section once, right after the village
 * numbers (approved 2026-11-19). Skipped when it is already there (or was removed on purpose and
 * the page has changed since — the check is only "is the block on the page"), and when the page
 * has unpublished changes, so a draft is never published by the seed.
 */
async function addResidentServicesToHome(
  payload: Payload,
  context: Record<string, unknown>,
  log: (m: string) => void,
) {
  const latest = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'home' } },
    limit: 1,
    depth: 0,
    locale: 'kn',
    draft: true,
  })
  const home = latest.docs[0]
  if (!home) return
  const layout = home.layout ?? []
  if (layout.some((block) => block.blockType === 'residentServices')) {
    log('• Home page already has the Resident services section — skipped')
    return
  }
  if (home._status === 'draft') {
    log('• Home page has unpublished changes — add the Resident services section in the admin')
    return
  }
  const source = content.residentServicesBlock
  const block = (locale: Locale) => ({
    blockType: source.blockType,
    ...pick(source.localized, locale),
    items: source.rows.items.map((row) => ({ ...row.shared, ...pick(row.localized, locale) })),
  })
  const stats = layout.findIndex((b) => b.blockType === 'villageStats')
  const at = stats >= 0 ? stats + 1 : Math.min(1, layout.length)
  const kn = await payload.update({
    collection: 'pages',
    id: home.id,
    locale: 'kn',
    depth: 0,
    context,
    data: { layout: [...layout.slice(0, at), block('kn'), ...layout.slice(at)] } as never,
  })
  const added = kn.layout?.[at]
  const en = await payload.findByID({
    collection: 'pages',
    id: home.id,
    locale: 'en',
    depth: 0,
    draft: true,
  })
  await payload.update({
    collection: 'pages',
    id: home.id,
    locale: 'en',
    depth: 0,
    context,
    data: {
      layout: (en.layout ?? []).map((b) =>
        b.id && b.id === added?.id ? withIds(block('en'), added) : b,
      ),
    } as never,
  })
  log('✓ Home page: Resident services section added after the village numbers')
}

type SeedPage = {
  slug: string
  title: content.L
  blocks: readonly {
    blockType: string
    shared?: Record<string, unknown>
    localized?: Partial<Record<string, content.L>>
    cta?: Link
    viewAll?: Link
    /** Other `link()` fields by name (e.g. `breadcrumbParent`). */
    links?: Record<string, Link>
    /** Group fields of localized text (e.g. `detail`). */
    groups?: Record<string, Partial<Record<string, content.L>>>
    /** Array fields (e.g. `cards`): one entry per row, same shape as a block. */
    rows?: Partial<
      Record<
        string,
        readonly {
          shared?: Record<string, unknown>
          localized?: Partial<Record<string, content.L>>
          cta?: Link
        }[]
      >
    >
  }[]
}

/** Create a published page in Kannada, then fill the same blocks in English. */
async function seedPage(
  payload: Payload,
  page: SeedPage,
  {
    force,
    context,
    log,
  }: { force: boolean; context: Record<string, unknown>; log: (m: string) => void },
) {
  const existing = await payload.find({
    collection: 'pages',
    where: { slug: { equals: page.slug } },
    limit: 1,
    draft: true,
  })
  if (existing.docs.length && !force) {
    log(`• Page "${page.title.en}" already exists — skipped`)
    return
  }

  const layout = (locale: Locale) =>
    page.blocks.map((block) => {
      const out: Record<string, unknown> = {
        blockType: block.blockType,
        ...(block.shared ?? {}),
        ...pick(block.localized, locale),
      }
      if (block.cta) out.cta = linkValue(block.cta, locale)
      if (block.viewAll) out.viewAll = linkValue(block.viewAll, locale)
      for (const [field, link] of Object.entries(block.links ?? {})) {
        out[field] = linkValue(link, locale)
      }
      for (const [field, group] of Object.entries(block.groups ?? {})) {
        out[field] = pick(group, locale)
      }
      for (const [field, rows] of Object.entries(block.rows ?? {})) {
        if (!rows) continue
        out[field] = rows.map((row) => ({
          ...(row.shared ?? {}),
          ...pick(row.localized, locale),
          ...(row.cta ? { cta: linkValue(row.cta, locale) } : {}),
        }))
      }
      return out
    })

  const knData = {
    title: page.title.kn,
    slug: page.slug,
    _status: 'published' as const,
    layout: layout('kn'),
  }

  // The layout union is wide; the seed data matches it block by block.
  const saved = existing.docs[0]
    ? await payload.update({
        collection: 'pages',
        id: existing.docs[0].id,
        locale: 'kn',
        context,
        data: knData as never,
      })
    : await payload.create({ collection: 'pages', locale: 'kn', context, data: knData as never })

  await payload.update({
    collection: 'pages',
    id: saved.id,
    locale: 'en',
    context,
    data: { title: page.title.en, layout: withIds(layout('en'), saved.layout) } as never,
  })
  log(`✓ Page "${page.title.en}" (${page.blocks.length} blocks)`)
}

/** Add the submenu rows (e.g. under Places) to an existing header, only where none exist yet. */
async function seedNavChildren(
  payload: Payload,
  context: Record<string, unknown>,
  log: (m: string) => void,
) {
  const kn = await payload.findGlobal({ slug: 'header', locale: 'kn', depth: 0 })
  const items = kn.navItems ?? []

  // A menu item may be a custom URL ("/places") or an internal link to the Places page.
  const pageIds = items.flatMap((item) =>
    item.link?.type === 'reference' && item.link.reference?.relationTo === 'pages'
      ? [item.link.reference.value as number]
      : [],
  )
  const pages = pageIds.length
    ? await payload.find({
        collection: 'pages',
        where: { id: { in: pageIds } },
        depth: 0,
        limit: pageIds.length,
        select: { slug: true },
      })
    : { docs: [] }
  const slugById = new Map(pages.docs.map((p) => [p.id, p.slug]))
  const pathOf = (item: (typeof items)[number]) =>
    item.link?.type === 'reference' && item.link.reference?.relationTo === 'pages'
      ? `/${slugById.get(item.link.reference.value as number) ?? ''}`
      : (item.link?.url ?? '')

  const wanted = Object.keys(content.navChildren)
  const targets = items.filter((item) => content.navChildren[pathOf(item)])
  const missing = wanted.filter((path) => !targets.some((t) => pathOf(t) === path))
  for (const path of missing) {
    log(`• Header submenu: no "${path}" menu item found — add the submenu in Header if needed`)
  }
  const toFill = targets.filter((item) => !item.children?.length)
  if (!toFill.length) return

  const children = (path: string, locale: Locale) =>
    content.navChildren[path]!.map((link) => ({ link: linkValue(link, locale) }))
  const withChildren = (list: typeof items, locale: Locale) =>
    list.map((item) => {
      const target = toFill.find((t) => t.id === item.id)
      return target ? { ...item, children: children(pathOf(target), locale) } : item
    })

  const savedKn = await payload.updateGlobal({
    slug: 'header',
    locale: 'kn',
    context,
    data: { navItems: withChildren(items, 'kn') },
  })
  const en = await payload.findGlobal({ slug: 'header', locale: 'en', depth: 0 })
  await payload.updateGlobal({
    slug: 'header',
    locale: 'en',
    context,
    data: { navItems: withIds(withChildren(en.navItems ?? [], 'en'), savedKn.navItems) },
  })
  log(`✓ Header submenu (${toFill.map(pathOf).join(', ')})`)
}
