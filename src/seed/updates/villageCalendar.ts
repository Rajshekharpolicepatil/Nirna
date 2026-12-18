import type { Payload, PayloadRequest } from 'payload'

/**
 * December 2026 — Village Calendar (content part of migration 20261218_village_calendar; run after
 * it with `pnpm content:village-calendar`, and used by the seed so a fresh site matches).
 *
 * - New page "Village calendar" (/calendar) with the full calendar.
 * - A "Coming up" strip on the homepage, after the "Need help?" box (or the village numbers).
 * - A "Calendar" item in the header menu (when there is room) and a footer link.
 * No dates are added: events, Gram Sabha meetings and notices appear by themselves; staff add
 * other dates (health camps, last dates…) in the admin.
 *
 * Running it twice changes nothing, and anything that already exists is left as it is.
 * `revert` removes exactly what this added. New Kannada wording is a first draft for review.
 */
type Locale = 'en' | 'kn'
type L<T = string> = Record<Locale, T>
type Block = Record<string, unknown> & { blockType: string; id?: string }
type Log = (line: string) => void
type Link = { type?: string; url?: string; label?: string; newTab?: boolean }

const context = { disableRevalidate: true }
const LOCALES: Locale[] = ['en', 'kn']
const URL = '/calendar'
const SLUG = 'calendar'

export const CALENDAR_TEXTS = {
  title: { en: 'Village calendar', kn: 'ಗ್ರಾಮ ಕ್ಯಾಲೆಂಡರ್' } as L,
  menu: { en: 'Calendar', kn: 'ಕ್ಯಾಲೆಂಡರ್' } as L,
  footer: { en: 'Village calendar', kn: 'ಗ್ರಾಮ ಕ್ಯಾಲೆಂಡರ್' } as L,
  hero: {
    en: {
      title: 'Village calendar',
      subtitle: 'Gram Sabha, health camps, last dates and village events, all in one place.',
      breadcrumbLabel: 'Calendar',
    },
    kn: {
      title: 'ಗ್ರಾಮ ಕ್ಯಾಲೆಂಡರ್',
      subtitle:
        'ಗ್ರಾಮ ಸಭೆ, ಆರೋಗ್ಯ ಶಿಬಿರ, ಕೊನೆಯ ದಿನಾಂಕಗಳು ಮತ್ತು ಊರಿನ ಕಾರ್ಯಕ್ರಮಗಳು, ಎಲ್ಲವೂ ಒಂದೇ ಕಡೆ.',
      breadcrumbLabel: 'ಕ್ಯಾಲೆಂಡರ್',
    },
  } as L<Record<string, string>>,
  labels: {
    en: {
      todayLabel: 'Today',
      nextDaysLabel: 'Next 7 days',
      laterLabel: 'Later',
      earlierLabel: 'Earlier',
      allLabel: 'All',
      allDayLabel: 'All day',
      daysLabel: '{n} days',
      untilLabel: 'until {date}',
      everyLabel: 'Every',
      monthlyLabel: 'Every month on the {day}',
      postponedLabel: 'Postponed',
      cancelledLabel: 'Cancelled',
      movedLabel: 'Moved to {date}',
      addToPhoneLabel: 'Add to my phone',
      shareLabel: 'Share',
      detailsLabel: 'Full details',
      closeLabel: 'Close',
      prevWeekLabel: 'Previous week',
      nextWeekLabel: 'Next week',
      emptyText: 'Nothing on the calendar for these days.',
    },
    kn: {
      todayLabel: 'ಇಂದು',
      nextDaysLabel: 'ಮುಂದಿನ 7 ದಿನಗಳು',
      laterLabel: 'ಮುಂದೆ',
      earlierLabel: 'ಹಿಂದಿನ',
      allLabel: 'ಎಲ್ಲಾ',
      allDayLabel: 'ದಿನವಿಡೀ',
      daysLabel: '{n} ದಿನ',
      untilLabel: '{date} ವರೆಗೆ',
      everyLabel: 'ಪ್ರತಿ',
      monthlyLabel: 'ಪ್ರತಿ ತಿಂಗಳ {day} ರಂದು',
      postponedLabel: 'ಮುಂದೂಡಲಾಗಿದೆ',
      cancelledLabel: 'ರದ್ದಾಗಿದೆ',
      movedLabel: 'ಹೊಸ ದಿನ: {date}',
      addToPhoneLabel: 'ನನ್ನ ಫೋನ್‌ಗೆ ಸೇರಿಸಿ',
      shareLabel: 'ಹಂಚಿ',
      detailsLabel: 'ಪೂರ್ಣ ವಿವರ',
      closeLabel: 'ಮುಚ್ಚಿ',
      prevWeekLabel: 'ಹಿಂದಿನ ವಾರ',
      nextWeekLabel: 'ಮುಂದಿನ ವಾರ',
      emptyText: 'ಈ ದಿನಗಳಲ್ಲಿ ಯಾವುದೇ ಕಾರ್ಯಕ್ರಮವಿಲ್ಲ.',
    },
  } as L<Record<string, string>>,
  groups: {
    en: {
      event: 'Events',
      gramSabha: 'Gram Sabha',
      health: 'Health',
      deadline: 'Last dates',
      school: 'School',
      notice: 'Notices',
      other: 'Other',
    },
    kn: {
      event: 'ಕಾರ್ಯಕ್ರಮ',
      gramSabha: 'ಗ್ರಾಮ ಸಭೆ',
      health: 'ಆರೋಗ್ಯ',
      deadline: 'ಕೊನೆಯ ದಿನ',
      school: 'ಶಾಲೆ',
      notice: 'ಸೂಚನೆ',
      other: 'ಇತರೆ',
    },
  } as L<Record<string, string>>,
  home: {
    en: { heading: 'Coming up', linkLabel: 'Calendar' },
    kn: { heading: 'ಮುಂದಿನ ದಿನಗಳು', linkLabel: 'ಕ್ಯಾಲೆಂಡರ್' },
  } as L<Record<string, string>>,
}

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

async function editPage(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  const existing = await findPage(payload, SLUG, req)
  if (direction === 'revert') {
    if (existing) {
      await payload.delete({ collection: 'pages', id: existing.id, ...opts(req) })
      log('✓ "Village calendar" page removed')
    }
    return
  }
  if (existing) return log('• "Village calendar" page already exists — left as it is')
  const hero = (locale: Locale) => ({
    blockType: 'pageHero',
    showBreadcrumb: true,
    accentLine: true,
    ...CALENDAR_TEXTS.hero[locale],
  })
  const calendar = (locale: Locale) => ({
    blockType: 'villageCalendar',
    variant: 'page',
    labels: CALENDAR_TEXTS.labels[locale],
    groups: CALENDAR_TEXTS.groups[locale],
  })
  // English first: it creates the blocks (shared settings + English words); Kannada then fills in.
  const created = await payload.create({
    collection: 'pages',
    locale: 'en',
    data: {
      title: CALENDAR_TEXTS.title.en,
      slug: SLUG,
      _status: 'published',
      layout: [hero('en'), calendar('en')],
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
      ? { ...b, ...CALENDAR_TEXTS.hero.kn }
      : { ...b, labels: CALENDAR_TEXTS.labels.kn, groups: CALENDAR_TEXTS.groups.kn },
  )
  await payload.update({
    collection: 'pages',
    id: created.id,
    locale: 'kn',
    data: { title: CALENDAR_TEXTS.title.kn, _status: 'published', layout: knLayout } as never,
    ...opts(req),
  })
  log('✓ "Village calendar" page created (both languages)')
}

async function editHome(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  const home = await findPage(payload, 'home', req)
  if (!home) return log('• homepage not found — skipped')
  if (direction === 'apply' && home._status === 'draft') {
    return log(
      '• homepage has unpublished changes — add the "Coming up" strip in the admin instead',
    )
  }
  for (const locale of LOCALES) {
    const doc = (await payload.findByID({
      collection: 'pages',
      id: home.id,
      locale,
      fallbackLocale: false,
      ...opts(req),
    })) as unknown as { layout?: Block[] }
    let layout = doc.layout ?? []
    const strip = layout.find((b) => b.blockType === 'villageCalendar' && b.variant === 'home')
    if (direction === 'revert') {
      if (!strip || locale !== 'en') continue
      layout = layout.filter((b) => b !== strip)
    } else if (strip) {
      if (strip.heading) continue
      Object.assign(strip, CALENDAR_TEXTS.home[locale])
    } else {
      // After the "Need help?" box, else after the village numbers, near the top.
      const help = layout.findIndex((b) => b.blockType === 'importantContacts')
      const stats = layout.findIndex((b) => b.blockType === 'villageStats')
      const after = help >= 0 ? help : stats
      layout.splice(after >= 0 ? after + 1 : Math.min(1, layout.length), 0, {
        blockType: 'villageCalendar',
        variant: 'home',
        ...CALENDAR_TEXTS.home[locale],
      })
    }
    await payload.update({
      collection: 'pages',
      id: home.id,
      locale,
      data: { layout } as never,
      ...opts(req),
    })
    log(`✓ homepage "Coming up" strip (${locale}, ${direction})`)
  }
}

/** A list of links with the calendar added (when there is room), or removed on revert; null = no change. */
function withCalendarLink<T extends { link?: Link }>(
  rows: T[],
  label: string,
  direction: 'apply' | 'revert',
  room: number,
  make: (link: Link) => T,
): T[] | null {
  const current = rows.find((r) => r.link?.url === URL)
  if (direction === 'revert') return current ? rows.filter((r) => r !== current) : null
  if (current?.link) {
    if (current.link.label) return null
    current.link.label = label
    return rows
  }
  if (rows.length >= room) return null
  return [...rows, make({ type: 'custom', url: URL, label, newTab: false })]
}

async function editMenu(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  type Item = { link?: Link; children?: Item[] | null }
  for (const locale of LOCALES) {
    const header = await payload.findGlobal({
      slug: 'header',
      locale,
      fallbackLocale: false,
      ...opts(req),
    })
    const items = withCalendarLink(
      (header.navItems ?? []) as Item[],
      CALENDAR_TEXTS.menu[locale],
      direction,
      8,
      (link) => ({ link }),
    )
    if (!items) {
      log(`• header menu (${locale}): nothing to change (or no room for another item)`)
      continue
    }
    await payload.updateGlobal({
      slug: 'header',
      locale,
      data: { navItems: items } as never,
      ...opts(req),
    })
    log(`✓ header menu (${locale}, ${direction})`)
  }
}

async function editFooter(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  type Row = { link?: Link }
  type Column = { links?: Row[] | null }
  for (const locale of LOCALES) {
    const footer = await payload.findGlobal({
      slug: 'footer',
      locale,
      fallbackLocale: false,
      ...opts(req),
    })
    const columns = (footer.columns ?? []) as Column[]
    if (!columns.length) {
      log(`• footer has no link columns (${locale}) — skipped`)
      continue
    }
    // The column that already has the calendar, else the one with the phone numbers, else the first.
    const has = (u: string) => (c: Column) => c.links?.some((l) => l.link?.url === u)
    const target = columns.find(has(URL)) ?? columns.find(has('/contacts')) ?? columns[0]!
    const links = withCalendarLink(
      target.links ?? [],
      CALENDAR_TEXTS.footer[locale],
      direction,
      8,
      (link) => ({
        link,
      }),
    )
    if (!links) {
      log(`• footer (${locale}): nothing to change (or no room)`)
      continue
    }
    target.links = links
    await payload.updateGlobal({ slug: 'footer', locale, data: { columns } as never, ...opts(req) })
    log(`✓ footer link (${locale}, ${direction})`)
  }
}

export async function applyVillageCalendar(
  payload: Payload,
  { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {},
) {
  await editPage(payload, log, req, 'apply')
  await editHome(payload, log, req, 'apply')
  await editMenu(payload, log, req, 'apply')
  await editFooter(payload, log, req, 'apply')
}

export async function revertVillageCalendar(
  payload: Payload,
  { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {},
) {
  await editFooter(payload, log, req, 'revert')
  await editMenu(payload, log, req, 'revert')
  await editHome(payload, log, req, 'revert')
  await editPage(payload, log, req, 'revert')
}
