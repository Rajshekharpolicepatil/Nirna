export type NavItem = { href: string; label: string; newTab?: boolean; children?: NavItem[] }

/** A nav item is active on its own page and its sub-pages; Home only on the exact home path. */
export function isActive(href: string, pathname: string, homeHref: string): boolean {
  if (href === homeHref) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** A parent menu item is also active while any of its submenu pages is open. */
export function isItemActive(item: NavItem, pathname: string, homeHref: string): boolean {
  return (
    isActive(item.href, pathname, homeHref) ||
    (item.children ?? []).some((child) => isActive(child.href, pathname, homeHref))
  )
}
