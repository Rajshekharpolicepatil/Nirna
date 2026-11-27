import 'server-only'

import type { FooterColumn } from '@/components/layout/SiteFooter'
import type { LogoData } from '@/components/layout/Logo'
import type { AccountLinks } from '@/components/layout/AccountButton'
import type { NavItem } from '@/components/layout/navItems'
import { accountHref } from '@/auth/paths'
import type { PayloadLinkType } from '@/components/Link'
import type { Locale } from '@/i18n/config'
import { resolveLink } from '@/utilities/link'
import { resolveImage } from '@/utilities/media'
import { getFooter, getHeader, getPublishedPageSlugs, getSiteSettings } from '@/utilities/queries'
import { reachable } from '@/utilities/routes'

type LinkRow = { link?: Partial<PayloadLinkType> | null; children?: LinkRow[] | null }

/** Links that can't be resolved (empty, a draft, or an address with no page) are dropped. */
const toNavItems = (rows: LinkRow[] | null | undefined, locale: Locale, pages: ReadonlySet<string>): NavItem[] =>
  (rows ?? []).flatMap(({ link, children }) => {
    if (!link?.label) return []
    const href = resolveLink(link as PayloadLinkType, locale)
    if (!href || (link.type !== 'reference' && !reachable(href, pages))) return []
    const sub = toNavItems(children, locale, pages)
    return [
      {
        href,
        label: link.label,
        newTab: Boolean(link.newTab),
        ...(sub.length ? { children: sub } : {}),
      },
    ]
  })

/** Header, footer and logo for one language, all from the CMS. */
export async function getSiteChrome(locale: Locale) {
  const [settings, header, footer, pageSlugs] = await Promise.all([
    getSiteSettings(locale),
    getHeader(locale),
    getFooter(locale),
    getPublishedPageSlugs(),
  ])
  const pages = new Set(pageSlugs)

  const logoImage = resolveImage(settings.logo, 'thumbnail')
  const logo: LogoData = {
    image: logoImage ? { src: logoImage.src, alt: logoImage.alt } : undefined,
    title: settings.logoTitle,
    subtitle: settings.logoSubtitle,
    homeLabel: settings.siteName ?? '',
  }

  const columns: FooterColumn[] = (footer.columns ?? []).flatMap((col) =>
    col.title ? [{ title: col.title, links: toNavItems(col.links, locale, pages) }] : [],
  )

  // The resident sign-in button (Header → "Resident sign-in button"); hidden when switched off or
  // when its labels are missing.
  const a = header.account
  const account: AccountLinks | null =
    a?.show !== false && a?.signIn && a?.myAccount
      ? {
          signIn: { href: accountHref(locale, 'login'), label: a.signIn },
          register: a.register ? { href: accountHref(locale, 'register'), label: a.register } : null,
          myAccount: { href: accountHref(locale, 'dashboard'), label: a.myAccount },
          unreadLabel: a.unread ?? '',
        }
      : null

  return {
    siteName: settings.siteName ?? '',
    account,
    siteDescription: settings.siteDescription ?? undefined,
    logo,
    navItems: toNavItems(header.navItems, locale, pages),
    footer: {
      columns,
      disclaimer: footer.disclaimer,
      copyright: footer.copyright?.replace('{year}', String(new Date().getFullYear())),
    },
  }
}
