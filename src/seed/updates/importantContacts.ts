import type { Payload, PayloadRequest } from 'payload'

/**
 * December 2026 — Important phone numbers (content part of migration 20261218_important_contacts;
 * run after it with `pnpm content:important-contacts`, and used by the seed so a fresh site matches).
 *
 * - New page "Important phone numbers" (/contacts) with the full list.
 * - A "Need help?" box on the homepage, right after the village numbers.
 * - The header menu's and footer's old "Contact" link (/contact, a page that never existed) now
 *   opens this page; where there is no such link, a "Helplines" link is added.
 * - Five state helplines (112, 108, 1098, 181, 1912) as UNPUBLISHED drafts with "Number checked"
 *   off: staff check each number, tick the box and publish. Nothing goes live unchecked.
 *
 * Running it twice changes nothing, and anything that already exists is left as it is.
 * `revert` removes exactly what this added (helpline drafts only while still unpublished).
 * New Kannada wording is a first draft for editorial review.
 */
type Locale = 'en' | 'kn'
type L<T = string> = Record<Locale, T>
type Block = Record<string, unknown> & { blockType: string; id?: string }
type Log = (line: string) => void
type Link = { type?: string; url?: string; label?: string; newTab?: boolean }

const context = { disableRevalidate: true }
const LOCALES: Locale[] = ['en', 'kn']
const URL = '/contacts'
const SLUG = 'contacts'

export const CONTACTS_TEXTS = {
  title: { en: 'Important phone numbers', kn: 'ಪ್ರಮುಖ ದೂರವಾಣಿ ಸಂಖ್ಯೆಗಳು' } as L,
  menu: { en: 'Helplines', kn: 'ಸಹಾಯವಾಣಿ' } as L,
  hero: {
    en: {
      title: 'Important phone numbers',
      subtitle: 'Tap a number to call. In an emergency, call 112.',
      breadcrumbLabel: 'Important numbers',
    },
    kn: {
      title: 'ಪ್ರಮುಖ ದೂರವಾಣಿ ಸಂಖ್ಯೆಗಳು',
      subtitle: 'ಕರೆ ಮಾಡಲು ಸಂಖ್ಯೆಯನ್ನು ಒತ್ತಿ. ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 112 ಗೆ ಕರೆ ಮಾಡಿ.',
      breadcrumbLabel: 'ಪ್ರಮುಖ ಸಂಖ್ಯೆಗಳು',
    },
  } as L<Record<string, string>>,
  labels: {
    en: {
      searchPlaceholder: 'Search: ASHA, lineman…',
      allLabel: 'All',
      callLabel: 'Call',
      copyLabel: 'Copy number',
      copiedLabel: 'Copied',
      whatsappLabel: 'WhatsApp',
      checkedOnLabel: 'Numbers checked on',
      noResultsText: 'No number found for this search.',
      emptyText: 'Numbers will be added soon. In an emergency, call 112.',
    },
    kn: {
      searchPlaceholder: 'ಹುಡುಕಿ: ಆಶಾ, ಲೈನ್‌ಮ್ಯಾನ್…',
      allLabel: 'ಎಲ್ಲಾ',
      callLabel: 'ಕರೆ ಮಾಡಿ',
      copyLabel: 'ಸಂಖ್ಯೆ ನಕಲಿಸಿ',
      copiedLabel: 'ನಕಲಿಸಲಾಗಿದೆ',
      whatsappLabel: 'ವಾಟ್ಸಾಪ್',
      checkedOnLabel: 'ಸಂಖ್ಯೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿದ ದಿನಾಂಕ:',
      noResultsText: 'ಈ ಹುಡುಕಾಟಕ್ಕೆ ಯಾವುದೇ ಸಂಖ್ಯೆ ಸಿಗಲಿಲ್ಲ.',
      emptyText: 'ಸಂಖ್ಯೆಗಳನ್ನು ಶೀಘ್ರದಲ್ಲೇ ಸೇರಿಸಲಾಗುವುದು. ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 112 ಗೆ ಕರೆ ಮಾಡಿ.',
    },
  } as L<Record<string, string>>,
  groups: {
    en: {
      emergency: 'Emergency',
      health: 'Health',
      panchayat: 'Panchayat and offices',
      powerWater: 'Electricity and water',
      education: 'Schools and education',
      farming: 'Farming and animals',
      transport: 'Transport',
      other: 'Other helplines',
    },
    kn: {
      emergency: 'ತುರ್ತು',
      health: 'ಆರೋಗ್ಯ',
      panchayat: 'ಪಂಚಾಯಿತಿ ಮತ್ತು ಕಚೇರಿಗಳು',
      powerWater: 'ವಿದ್ಯುತ್ ಮತ್ತು ನೀರು',
      education: 'ಶಾಲೆ ಮತ್ತು ಶಿಕ್ಷಣ',
      farming: 'ಕೃಷಿ ಮತ್ತು ಪಶುಸಂಗೋಪನೆ',
      transport: 'ಸಾರಿಗೆ',
      other: 'ಇತರ ಸಹಾಯವಾಣಿಗಳು',
    },
  } as L<Record<string, string>>,
  home: {
    en: {
      heading: 'Need help?',
      text: 'Ambulance, ASHA worker, lineman and other important numbers. Call with one tap.',
      buttonLabel: 'All important numbers',
    },
    kn: {
      heading: 'ಸಹಾಯ ಬೇಕೇ?',
      text: 'ಆಂಬುಲೆನ್ಸ್, ಆಶಾ ಕಾರ್ಯಕರ್ತೆ, ಲೈನ್‌ಮ್ಯಾನ್ ಮತ್ತು ಇತರ ಪ್ರಮುಖ ಸಂಖ್ಯೆಗಳು. ಒಂದೇ ಸ್ಪರ್ಶದಲ್ಲಿ ಕರೆ ಮಾಡಿ.',
      buttonLabel: 'ಎಲ್ಲಾ ಪ್ರಮುಖ ಸಂಖ್ಯೆಗಳು',
    },
  } as L<Record<string, string>>,
}

/** State-wide helplines, added unpublished for staff to check (never village data). */
export const HELPLINES: {
  number: string
  category: string
  order: number
  role: L
  about: L
  hours: L
}[] = [
  {
    number: '112',
    category: 'emergency',
    order: 1,
    role: { en: 'Emergency', kn: 'ತುರ್ತು ಸಹಾಯ' },
    about: {
      en: 'Police, fire, ambulance: all emergencies',
      kn: 'ಪೊಲೀಸ್, ಅಗ್ನಿಶಾಮಕ, ಆಂಬುಲೆನ್ಸ್: ಎಲ್ಲಾ ತುರ್ತು ಸಂದರ್ಭಗಳಿಗೆ',
    },
    hours: { en: '24 hours', kn: '24 ಗಂಟೆ' },
  },
  {
    number: '108',
    category: 'emergency',
    order: 2,
    role: { en: 'Ambulance', kn: 'ಆಂಬುಲೆನ್ಸ್' },
    about: { en: 'Free ambulance service', kn: 'ಉಚಿತ ಆಂಬುಲೆನ್ಸ್ ಸೇವೆ' },
    hours: { en: '24 hours', kn: '24 ಗಂಟೆ' },
  },
  {
    number: '1912',
    category: 'power-water',
    order: 1,
    role: { en: 'Electricity complaints (ESCOM)', kn: 'ವಿದ್ಯುತ್ ದೂರು (ಎಸ್ಕಾಂ)' },
    about: { en: 'Power cuts, broken wires', kn: 'ವಿದ್ಯುತ್ ಕಡಿತ, ತುಂಡಾದ ತಂತಿಗಳು' },
    hours: { en: '24 hours', kn: '24 ಗಂಟೆ' },
  },
  {
    number: '1098',
    category: 'other',
    order: 1,
    role: { en: 'Child helpline', kn: 'ಮಕ್ಕಳ ಸಹಾಯವಾಣಿ' },
    about: { en: 'Help for children in trouble', kn: 'ತೊಂದರೆಯಲ್ಲಿರುವ ಮಕ್ಕಳಿಗೆ ಸಹಾಯ' },
    hours: { en: '24 hours', kn: '24 ಗಂಟೆ' },
  },
  {
    number: '181',
    category: 'other',
    order: 2,
    role: { en: 'Women helpline', kn: 'ಮಹಿಳಾ ಸಹಾಯವಾಣಿ' },
    about: { en: 'Safety and help for women', kn: 'ಮಹಿಳೆಯರ ಸುರಕ್ಷತೆ ಮತ್ತು ಸಹಾಯ' },
    hours: { en: '24 hours', kn: '24 ಗಂಟೆ' },
  },
]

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

const listBlock = (locale: Locale) => ({
  blockType: 'importantContacts',
  variant: 'page',
  labels: CONTACTS_TEXTS.labels[locale],
  groups: CONTACTS_TEXTS.groups[locale],
})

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
      log('✓ "Important phone numbers" page removed')
    }
    return
  }
  if (existing) return log('• "Important phone numbers" page already exists — left as it is')
  const hero = (locale: Locale) => ({
    blockType: 'pageHero',
    showBreadcrumb: true,
    accentLine: true,
    ...CONTACTS_TEXTS.hero[locale],
  })
  // English first: it creates the blocks (shared settings + English words); Kannada then fills in.
  const created = await payload.create({
    collection: 'pages',
    locale: 'en',
    data: {
      title: CONTACTS_TEXTS.title.en,
      slug: SLUG,
      _status: 'published',
      layout: [hero('en'), listBlock('en')],
    } as never,
    ...opts(req),
  })
  const en = (await payload.findByID({
    collection: 'pages',
    id: created.id,
    locale: 'en',
    ...opts(req),
  })) as unknown as {
    layout: Block[]
  }
  const knLayout = en.layout.map((b) =>
    b.blockType === 'pageHero'
      ? { ...b, ...CONTACTS_TEXTS.hero.kn }
      : { ...b, labels: CONTACTS_TEXTS.labels.kn, groups: CONTACTS_TEXTS.groups.kn },
  )
  await payload.update({
    collection: 'pages',
    id: created.id,
    locale: 'kn',
    data: { title: CONTACTS_TEXTS.title.kn, _status: 'published', layout: knLayout } as never,
    ...opts(req),
  })
  log('✓ "Important phone numbers" page created (both languages)')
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
    return log('• homepage has unpublished changes — add the "Need help?" box in the admin instead')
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
    const box = layout.find((b) => b.blockType === 'importantContacts' && b.variant === 'home')
    if (direction === 'revert') {
      if (!box || locale !== 'en') continue
      layout = layout.filter((b) => b !== box)
    } else if (box) {
      if (box.heading) continue
      Object.assign(box, CONTACTS_TEXTS.home[locale])
    } else {
      // Right after the village numbers (which sit over the welcome banner), near the top.
      const stats = layout.findIndex((b) => b.blockType === 'villageStats')
      layout.splice(stats >= 0 ? stats + 1 : Math.min(1, layout.length), 0, {
        blockType: 'importantContacts',
        variant: 'home',
        ...CONTACTS_TEXTS.home[locale],
      })
    }
    await payload.update({
      collection: 'pages',
      id: home.id,
      locale,
      data: { layout } as never,
      ...opts(req),
    })
    log(`✓ homepage "Need help?" box (${locale}, ${direction})`)
  }
}

/** The old "Contact" link: its page never existed (404), so it now opens the phone numbers. */
const OLD_URL = '/contact'

/**
 * A list of links (menu items or a footer column) with this page added: the old "/contact" link
 * is pointed here (label kept), else a "Helplines" link is added when there is room.
 * Returns null when nothing changes. `revert` points it back, or removes the link it added.
 */
function withContactsLink<T extends { link?: Link }>(
  rows: T[],
  locale: Locale,
  direction: 'apply' | 'revert',
  room: number,
  make: (link: Link) => T,
): T[] | null {
  const current = rows.find((r) => r.link?.url === URL)
  if (direction === 'revert') {
    if (!current?.link) return null
    if (current.link.label === CONTACTS_TEXTS.menu[locale]) return rows.filter((r) => r !== current)
    current.link.url = OLD_URL
    return rows
  }
  if (current?.link) {
    if (current.link.label) return null
    current.link.label = CONTACTS_TEXTS.menu[locale]
    return rows
  }
  const old = rows.find((r) => r.link?.url === OLD_URL)
  if (old?.link) {
    old.link.url = URL
    return rows
  }
  if (rows.length >= room) return null
  return [
    ...rows,
    make({ type: 'custom', url: URL, label: CONTACTS_TEXTS.menu[locale], newTab: false }),
  ]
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
    const items = withContactsLink(
      (header.navItems ?? []) as Item[],
      locale,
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
    // The column that already has this page or the old Contact link, else the first one.
    const target =
      columns.find((c) => c.links?.some((l) => l.link?.url === URL || l.link?.url === OLD_URL)) ??
      columns[0]!
    const links = withContactsLink(target.links ?? [], locale, direction, 8, (link) => ({ link }))
    if (!links) {
      log(`• footer (${locale}): nothing to change`)
      continue
    }
    target.links = links
    await payload.updateGlobal({ slug: 'footer', locale, data: { columns } as never, ...opts(req) })
    log(`✓ footer link (${locale}, ${direction})`)
  }
}

async function editHelplines(
  payload: Payload,
  log: Log,
  req: PayloadRequest | undefined,
  direction: 'apply' | 'revert',
) {
  // (A where-query on the numbers array fails on draft reads, so the short list is checked here.)
  const all = await payload.find({
    collection: 'important-contacts',
    limit: 500,
    draft: true,
    locale: 'en',
    pagination: false,
    ...opts(req),
  })
  for (const h of HELPLINES) {
    const existing = all.docs.find((d) => d.numbers?.some((n) => n.number === h.number))
    if (direction === 'revert') {
      if (existing && existing._status !== 'published') {
        await payload.delete({ collection: 'important-contacts', id: existing.id, ...opts(req) })
        log(`✓ helpline ${h.number} draft removed`)
      }
      continue
    }
    if (existing) {
      log(`• helpline ${h.number} already exists — left as it is`)
      continue
    }
    const created = await payload.create({
      collection: 'important-contacts',
      locale: 'kn',
      draft: true,
      data: {
        role: h.role.kn,
        about: h.about.kn,
        hours: h.hours.kn,
        category: h.category,
        order: h.order,
        numberChecked: false,
        numbers: [{ number: h.number, whatsapp: false }],
        _status: 'draft',
      } as never,
      ...opts(req),
    })
    await payload.update({
      collection: 'important-contacts',
      id: created.id,
      locale: 'en',
      draft: true,
      data: { role: h.role.en, about: h.about.en, hours: h.hours.en, _status: 'draft' } as never,
      ...opts(req),
    })
    log(`✓ helpline ${h.number} added as an unpublished draft (check and publish it)`)
  }
}

export async function applyImportantContacts(
  payload: Payload,
  { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {},
) {
  await editPage(payload, log, req, 'apply')
  await editHome(payload, log, req, 'apply')
  await editMenu(payload, log, req, 'apply')
  await editFooter(payload, log, req, 'apply')
  await editHelplines(payload, log, req, 'apply')
}

export async function revertImportantContacts(
  payload: Payload,
  { req, log = console.log }: { req?: PayloadRequest; log?: Log } = {},
) {
  await editHelplines(payload, log, req, 'revert')
  await editFooter(payload, log, req, 'revert')
  await editMenu(payload, log, req, 'revert')
  await editHome(payload, log, req, 'revert')
  await editPage(payload, log, req, 'revert')
}
