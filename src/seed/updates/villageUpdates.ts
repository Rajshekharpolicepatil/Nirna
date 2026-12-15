import type { Payload, PayloadRequest } from 'payload'

/**
 * December 2026 — "Village Updates" and "Our Achievers" (content part of migration
 * 20261214_village_updates_achievers, also used by the seed so a fresh site matches).
 *
 * - News page and menu are renamed "Village Updates" (ಗ್ರಾಮದ ಸುದ್ದಿ); the page explains what it
 *   holds; the News portal gets an "Achievement" filter label.
 * - Homepage: the news card heading follows, and a "Village Pride" strip of the latest achievers
 *   is added after the card row (it shows nothing until an achievement is published).
 * - New page "Our Achievers" (/achievers) and a menu entry under Village Updates.
 *
 * Only words still matching the ORIGINAL text are changed (anything an editor rewrote is left as
 * it is) and running it twice changes nothing. `revert` undoes exactly these changes.
 * New Kannada wording is a first draft for editorial review.
 */
type Locale = 'en' | 'kn'
type L<T = string> = Record<Locale, T>
type Block = Record<string, unknown> & { blockType: string; id?: string }
type Log = (line: string) => void

const context = { disableRevalidate: true }
const LOCALES: Locale[] = ['en', 'kn']

/** [page slug, block type (or "page" for the page title), field, original, new] */
const TEXT_EDITS: { page: string; block: string; field: string; from: L; to: L }[] = [
  {
    page: 'news',
    block: 'page',
    field: 'title',
    from: { en: 'News', kn: 'ಸುದ್ದಿ' },
    to: { en: 'Village Updates', kn: 'ಗ್ರಾಮದ ಸುದ್ದಿ' },
  },
  {
    page: 'news',
    block: 'pageHero',
    field: 'title',
    from: { en: 'News & Announcements', kn: 'ಸುದ್ದಿ ಮತ್ತು ಪ್ರಕಟಣೆಗಳು' },
    to: { en: 'Village Updates', kn: 'ಗ್ರಾಮದ ಸುದ್ದಿ' },
  },
  {
    page: 'news',
    block: 'pageHero',
    field: 'subtitle',
    from: {
      en: 'The latest news from Nirna, Bidar district, Karnataka and India.',
      kn: 'ನಿರ್ಣಾ, ಬೀದರ್ ಜಿಲ್ಲೆ, ಕರ್ನಾಟಕ ಮತ್ತು ಭಾರತದ ಇತ್ತೀಚಿನ ಸುದ್ದಿ.',
    },
    to: {
      en: 'What is happening in Nirna: festivals, school results, health camps, works, notices and our achievers.',
      kn: 'ನಿರ್ಣಾದಲ್ಲಿ ಏನು ನಡೆಯುತ್ತಿದೆ: ಹಬ್ಬಗಳು, ಶಾಲಾ ಫಲಿತಾಂಶಗಳು, ಆರೋಗ್ಯ ಶಿಬಿರಗಳು, ಕಾಮಗಾರಿಗಳು, ಸೂಚನೆಗಳು ಮತ್ತು ನಮ್ಮ ಸಾಧಕರು.',
    },
  },
  {
    page: 'news',
    block: 'pageHero',
    field: 'breadcrumbLabel',
    from: { en: 'News', kn: 'ಸುದ್ದಿ' },
    to: { en: 'Village Updates', kn: 'ಗ್ರಾಮದ ಸುದ್ದಿ' },
  },
  {
    page: 'news',
    block: 'newsPortal',
    field: 'achievementLabel',
    from: { en: '', kn: '' },
    to: { en: 'Achievement', kn: 'ಸಾಧನೆ' },
  },
  {
    page: 'news',
    block: 'newsPortal',
    field: 'emptyText',
    from: {
      en: 'News will appear here once it is published.',
      kn: 'ಸುದ್ದಿ ಪ್ರಕಟವಾದ ನಂತರ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.',
    },
    to: {
      en: 'Village updates will appear here once a reporter or the Panchayat publishes them.',
      kn: 'ವರದಿಗಾರರು ಅಥವಾ ಪಂಚಾಯಿತಿ ಪ್ರಕಟಿಸಿದ ನಂತರ ಗ್ರಾಮದ ಸುದ್ದಿಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    },
  },
  {
    page: 'home',
    block: 'latestNews',
    field: 'heading',
    from: { en: 'Latest News & Announcements', kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿ ಮತ್ತು ಪ್ರಕಟಣೆಗಳು' },
    to: { en: 'Village Updates', kn: 'ಗ್ರಾಮದ ಸುದ್ದಿ' },
  },
]

const MENU = {
  news: { from: { en: 'News', kn: 'ಸುದ್ದಿ' }, to: { en: 'Village Updates', kn: 'ಗ್ರಾಮದ ಸುದ್ದಿ' } },
  achievers: { url: '/achievers', label: { en: 'Our Achievers', kn: 'ನಮ್ಮ ಸಾಧಕರು' } },
}

const PRIDE: L<Record<string, unknown>> = {
  en: {
    heading: 'Village Pride',
    subheading: 'Awards and achievements of the people of Nirna',
    cta: { label: 'All achievers' },
  },
  kn: {
    heading: 'ಗ್ರಾಮದ ಹೆಮ್ಮೆ',
    subheading: 'ನಿರ್ಣಾದ ಜನರ ಪ್ರಶಸ್ತಿಗಳು ಮತ್ತು ಸಾಧನೆಗಳು',
    cta: { label: 'ಎಲ್ಲ ಸಾಧಕರು' },
  },
}

const ACHIEVERS_PAGE = {
  slug: 'achievers',
  title: { en: 'Our Achievers', kn: 'ನಮ್ಮ ಸಾಧಕರು' } as L,
  hero: {
    en: {
      title: 'Our Achievers',
      subtitle:
        'People of Nirna who made the village proud: toppers, sportspersons, farmers, artists, soldiers and more.',
      breadcrumbLabel: 'Our Achievers',
      breadcrumbParent: { label: 'Village Updates' },
    },
    kn: {
      title: 'ನಮ್ಮ ಸಾಧಕರು',
      subtitle:
        'ಗ್ರಾಮಕ್ಕೆ ಹೆಮ್ಮೆ ತಂದ ನಿರ್ಣಾದ ಜನರು: ಪ್ರತಿಭಾವಂತ ವಿದ್ಯಾರ್ಥಿಗಳು, ಕ್ರೀಡಾಪಟುಗಳು, ರೈತರು, ಕಲಾವಿದರು, ಯೋಧರು ಮತ್ತು ಇನ್ನಷ್ಟು.',
      breadcrumbLabel: 'ನಮ್ಮ ಸಾಧಕರು',
      breadcrumbParent: { label: 'ಗ್ರಾಮದ ಸುದ್ದಿ' },
    },
  } as L<Record<string, unknown>>,
  list: {
    en: {
      allFieldsLabel: 'All fields',
      allYearsLabel: 'All years',
      yearLabel: 'Year',
      educationLabel: 'Education',
      sportsLabel: 'Sports',
      agricultureLabel: 'Agriculture',
      artsLabel: 'Arts & Culture',
      governmentJobLabel: 'Government job',
      defenceLabel: 'Defence & Police',
      socialServiceLabel: 'Social service',
      otherLabel: 'Other',
      villageLevel: 'Village',
      talukLevel: 'Taluk',
      districtLevel: 'District',
      stateLevel: 'State',
      nationalLevel: 'National',
      internationalLevel: 'International',
      emptyText: 'Achievers will appear here once the Panchayat or a reporter publishes them.',
      noResultsText: 'No achievers match your selection.',
      previousLabel: 'Previous',
      nextLabel: 'Next',
      pageLabel: 'Page {page} of {total}',
    },
    kn: {
      allFieldsLabel: 'ಎಲ್ಲ ಕ್ಷೇತ್ರಗಳು',
      allYearsLabel: 'ಎಲ್ಲ ವರ್ಷಗಳು',
      yearLabel: 'ವರ್ಷ',
      educationLabel: 'ಶಿಕ್ಷಣ',
      sportsLabel: 'ಕ್ರೀಡೆ',
      agricultureLabel: 'ಕೃಷಿ',
      artsLabel: 'ಕಲೆ ಮತ್ತು ಸಂಸ್ಕೃತಿ',
      governmentJobLabel: 'ಸರ್ಕಾರಿ ಉದ್ಯೋಗ',
      defenceLabel: 'ಸೇನೆ ಮತ್ತು ಪೊಲೀಸ್',
      socialServiceLabel: 'ಸಮಾಜ ಸೇವೆ',
      otherLabel: 'ಇತರೆ',
      villageLevel: 'ಗ್ರಾಮ',
      talukLevel: 'ತಾಲ್ಲೂಕು',
      districtLevel: 'ಜಿಲ್ಲೆ',
      stateLevel: 'ರಾಜ್ಯ',
      nationalLevel: 'ರಾಷ್ಟ್ರ',
      internationalLevel: 'ಅಂತರರಾಷ್ಟ್ರೀಯ',
      emptyText: 'ಪಂಚಾಯಿತಿ ಅಥವಾ ವರದಿಗಾರರು ಪ್ರಕಟಿಸಿದ ನಂತರ ಸಾಧಕರು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತಾರೆ.',
      noResultsText: 'ಹೊಂದುವ ಸಾಧಕರು ಇಲ್ಲ.',
      previousLabel: 'ಹಿಂದಿನ',
      nextLabel: 'ಮುಂದಿನ',
      pageLabel: 'ಪುಟ {page} / {total}',
    },
  } as L<Record<string, unknown>>,
}

/** Blocks that sit side by side in one card row on the homepage (see RenderBlocks CARD_SPANS). */
const CARD_BLOCKS = new Set([
  'explorePlaces',
  'mapPreview',
  'educationHealth',
  'latestNews',
  'developmentPreview',
])

const same = (a: unknown, b: unknown) => String(a ?? '').trim() === String(b ?? '').trim()
const opts = (req?: PayloadRequest) =>
  ({ depth: 0, context, overrideAccess: true, ...(req && { req }) }) as const

async function findPage(payload: Payload, slug: string, req?: PayloadRequest) {
  const found = await payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    limit: 1,
    draft: true,
    locale: 'en',
    ...opts(req),
  })
  return found.docs[0]
}

async function editTexts(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  for (const slug of [...new Set(TEXT_EDITS.map((e) => e.page))]) {
    const page = await findPage(payload, slug, req)
    if (!page) {
      log(`• page "${slug}" not found — skipped`)
      continue
    }
    for (const locale of LOCALES) {
      const doc = (await payload.findByID({
        collection: 'pages',
        id: page.id,
        locale,
        fallbackLocale: false,
        ...opts(req),
      })) as unknown as {
        title?: string
        layout?: Block[]
      }
      const layout = doc.layout ?? []
      const data: Record<string, unknown> = {}
      let changed = 0
      for (const edit of TEXT_EDITS.filter((e) => e.page === slug)) {
        const from = direction === 'apply' ? edit.from[locale] : edit.to[locale]
        const to = direction === 'apply' ? edit.to[locale] : edit.from[locale]
        if (edit.block === 'page') {
          if (same(doc.title, from) && !same(doc.title, to)) {
            data.title = to
            changed++
          }
          continue
        }
        for (const block of layout.filter((b) => b.blockType === edit.block)) {
          if (same(block[edit.field], to)) continue
          if (!same(block[edit.field], from)) {
            log(
              `• ${slug} › ${edit.block}.${edit.field} (${locale}) was edited by someone — left as it is`,
            )
            continue
          }
          block[edit.field] = to || null
          changed++
        }
      }
      if (changed) {
        await payload.update({
          collection: 'pages',
          id: page.id,
          locale,
          data: { ...data, layout } as never,
          ...opts(req),
        })
        log(`✓ ${slug} (${locale}): ${changed} change(s)`)
      }
    }
  }
}

async function editMenu(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  type Item = {
    link?: { type?: string; url?: string; label?: string; newTab?: boolean }
    children?: Item[] | null
  }
  // The structure (the new submenu entry) is shared by both languages: add / remove it once, then
  // fill each language's labels.
  for (const locale of LOCALES) {
    const header = await payload.findGlobal({
      slug: 'header',
      locale,
      fallbackLocale: false,
      ...opts(req),
    })
    const items = (header.navItems ?? []) as Item[]
    const news = items.find((i) => i.link?.url === '/news')
    if (!news?.link) {
      log(`• menu: no "/news" item (${locale}) — skipped`)
      continue
    }
    const { from, to } =
      direction === 'apply' ? MENU.news : { from: MENU.news.to, to: MENU.news.from }
    if (same(news.link.label, from[locale])) news.link.label = to[locale]
    const children = news.children ?? []
    const existing = children.find((c) => c.link?.url === MENU.achievers.url)
    if (direction === 'apply') {
      if (existing?.link) existing.link.label = existing.link.label || MENU.achievers.label[locale]
      else
        children.push({
          link: {
            type: 'custom',
            url: MENU.achievers.url,
            label: MENU.achievers.label[locale],
            newTab: false,
          },
        })
      news.children = children
    } else {
      news.children = children.filter((c) => c.link?.url !== MENU.achievers.url)
    }
    await payload.updateGlobal({
      slug: 'header',
      locale,
      data: { navItems: items } as never,
      ...opts(req),
    })
    log(`✓ header menu (${locale})`)
  }
}

async function editHomePride(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  const home = await findPage(payload, 'home', req)
  if (!home) return log('• homepage not found — skipped')
  // English first: it creates the block (shared settings + English words); Kannada then fills in.
  for (const locale of LOCALES) {
    const doc = (await payload.findByID({
      collection: 'pages',
      id: home.id,
      locale,
      fallbackLocale: false,
      ...opts(req),
    })) as unknown as {
      layout?: Block[]
    }
    let layout = doc.layout ?? []
    const pride = layout.find((b) => b.blockType === 'villagePride')
    if (direction === 'revert') {
      if (!pride || locale !== 'en') continue
      layout = layout.filter((b) => b.blockType !== 'villagePride')
    } else if (pride) {
      if (pride.heading) continue
      Object.assign(pride, {
        ...PRIDE[locale],
        cta: { ...(pride.cta as object), ...(PRIDE[locale].cta as object) },
      })
    } else {
      // After the card row that holds "Latest news" (never inside it, which would split the row).
      let at = layout.findIndex((b) => b.blockType === 'latestNews')
      if (at === -1) at = layout.length - 1
      while (at + 1 < layout.length && CARD_BLOCKS.has(layout[at + 1]!.blockType)) at++
      layout.splice(at + 1, 0, {
        blockType: 'villagePride',
        limit: 4,
        ...PRIDE[locale],
        cta: { type: 'custom', url: '/achievers', newTab: false, ...(PRIDE[locale].cta as object) },
      })
    }
    await payload.update({
      collection: 'pages',
      id: home.id,
      locale,
      data: { layout } as never,
      ...opts(req),
    })
    log(`✓ homepage Village Pride (${locale}, ${direction})`)
  }
}

async function editAchieversPage(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  const existing = await findPage(payload, ACHIEVERS_PAGE.slug, req)
  if (direction === 'revert') {
    if (existing) {
      await payload.delete({ collection: 'pages', id: existing.id, ...opts(req) })
      log('✓ "Our Achievers" page removed')
    }
    return
  }
  if (existing) return log('• "Our Achievers" page already exists — left as it is')
  const hero = (locale: Locale) => ({
    blockType: 'pageHero',
    showBreadcrumb: true,
    accentLine: true,
    ...ACHIEVERS_PAGE.hero[locale],
    breadcrumbParent: {
      type: 'custom',
      url: '/news',
      newTab: false,
      ...(ACHIEVERS_PAGE.hero[locale].breadcrumbParent as object),
    },
  })
  const created = await payload.create({
    collection: 'pages',
    locale: 'en',
    data: {
      title: ACHIEVERS_PAGE.title.en,
      slug: ACHIEVERS_PAGE.slug,
      _status: 'published',
      layout: [hero('en'), { blockType: 'achieversList', pageSize: 12, ...ACHIEVERS_PAGE.list.en }],
    } as never,
    ...opts(req),
  })
  const en = (await payload.findByID({
    collection: 'pages',
    id: created.id,
    locale: 'en',
    ...opts(req),
  })) as unknown as { layout: Block[] }
  const knLayout = en.layout.map((b) =>
    b.blockType === 'pageHero'
      ? {
          ...b,
          ...ACHIEVERS_PAGE.hero.kn,
          breadcrumbParent: {
            ...(b.breadcrumbParent as object),
            ...(ACHIEVERS_PAGE.hero.kn.breadcrumbParent as object),
          },
        }
      : { ...b, ...ACHIEVERS_PAGE.list.kn },
  )
  await payload.update({
    collection: 'pages',
    id: created.id,
    locale: 'kn',
    data: { title: ACHIEVERS_PAGE.title.kn, _status: 'published', layout: knLayout } as never,
    ...opts(req),
  })
  log('✓ "Our Achievers" page created (both languages)')
}

export async function applyVillageUpdates(
  payload: Payload,
  { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {},
) {
  await editTexts(payload, log, req, 'apply')
  await editMenu(payload, log, req, 'apply')
  await editAchieversPage(payload, log, req, 'apply')
  await editHomePride(payload, log, req, 'apply')
}

export async function revertVillageUpdates(
  payload: Payload,
  { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {},
) {
  await editHomePride(payload, log, req, 'revert')
  await editAchieversPage(payload, log, req, 'revert')
  await editMenu(payload, log, req, 'revert')
  await editTexts(payload, log, req, 'revert')
}
