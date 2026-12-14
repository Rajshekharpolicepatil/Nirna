'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

import { isActive, isItemActive, type NavItem } from './navItems'

const HOVER_CLOSE_DELAY_MS = 250

const newTabProps = (item: NavItem) =>
  item.newTab ? { target: '_blank' as const, rel: 'noopener noreferrer' } : {}

/**
 * Desktop menu (lg and up). Highlights the current section with the green underline.
 * Items with a submenu (e.g. Places ▾) open on hover, on keyboard focus, or by clicking the
 * arrow; Escape or clicking elsewhere closes it.
 */
export function MainNav({
  items,
  label,
  submenuLabel,
  homeHref,
}: {
  items: NavItem[]
  label: string
  /** e.g. "Show {item} submenu" — names the arrow button differently from the link. */
  submenuLabel: string
  homeHref: string
}) {
  const pathname = usePathname() || ''
  const [openHref, setOpenHref] = useState<string | null>(null)
  const navRef = useRef<HTMLElement>(null)
  const baseId = useId()
  // Closing on mouse-leave waits a moment, so moving the pointer from "Places ▾" down to the
  // submenu (even a little diagonally) never closes it on the way.
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = null
  }
  const openNow = (href: string) => {
    cancelClose()
    setOpenHref(href)
  }
  const closeSoon = (href: string) => {
    cancelClose()
    closeTimer.current = setTimeout(
      () => setOpenHref((h) => (h === href ? null : h)),
      HOVER_CLOSE_DELAY_MS,
    )
  }
  useEffect(() => cancelClose, [])

  // Close when the page changes.
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpenHref(null)
  }

  useEffect(() => {
    if (!openHref) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenHref(null)
    const onClick = (e: MouseEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setOpenHref(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [openHref])

  const linkClass = (active: boolean) =>
    `relative block px-2.5 py-2 text-[0.95rem] transition-colors after:absolute after:inset-x-2.5 after:-bottom-0.5 after:h-0.5 after:rounded-full after:transition-colors ${
      active
        ? 'font-semibold text-primary after:bg-primary'
        : 'text-ink after:bg-transparent hover:text-primary'
    }`

  return (
    <nav ref={navRef} aria-label={label} className="hidden lg:block">
      <ul className="flex items-center gap-1 xl:gap-2">
        {items.map((item, i) => {
          const active = isItemActive(item, pathname, homeHref)
          if (!item.children?.length) {
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  {...newTabProps(item)}
                  aria-current={isActive(item.href, pathname, homeHref) ? 'page' : undefined}
                  className={linkClass(active)}
                >
                  {item.label}
                </Link>
              </li>
            )
          }

          const menuId = `${baseId}-menu-${i}`
          const open = openHref === item.href
          return (
            <li
              key={item.href}
              className="group relative flex items-center"
              onMouseEnter={() => openNow(item.href)}
              onMouseLeave={() => closeSoon(item.href)}
              // Close when keyboard focus moves out of this item and its submenu.
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setOpenHref((h) => (h === item.href ? null : h))
                }
              }}
            >
              <Link
                href={item.href}
                {...newTabProps(item)}
                aria-current={isActive(item.href, pathname, homeHref) ? 'page' : undefined}
                className={`${linkClass(active)} pr-1`}
              >
                {item.label}
              </Link>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={menuId}
                aria-label={submenuLabel.replace('{item}', item.label)}
                onClick={() => {
                  cancelClose()
                  setOpenHref(open ? null : item.href)
                }}
                className={`-ml-1 rounded p-1 ${active ? 'text-primary' : 'text-ink hover:text-primary'}`}
              >
                <svg
                  viewBox="0 0 20 20"
                  aria-hidden
                  className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
                  fill="currentColor"
                >
                  <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
                </svg>
              </button>
              {/* pt-2 (not a margin) keeps the space between the button and the submenu inside this
                  item, so the pointer never "leaves" while moving down to it. */}
              <div hidden={!open} className="absolute top-full left-0 z-40 pt-2">
                <ul
                  id={menuId}
                  onFocus={() => openNow(item.href)}
                  className="min-w-56 rounded-xl border border-border bg-surface p-2 shadow-lg"
                >
                  {item.children.map((child) => {
                    const childActive = isActive(child.href, pathname, homeHref)
                    return (
                      <li key={child.href}>
                        <Link
                          href={child.href}
                          {...newTabProps(child)}
                          aria-current={childActive ? 'page' : undefined}
                          className={`block rounded-lg px-3 py-2 text-sm ${
                            childActive
                              ? 'bg-primary-soft font-semibold text-primary'
                              : 'text-ink hover:bg-surface-muted hover:text-primary'
                          }`}
                        >
                          {child.label}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
