export const JIOAICLOUD_URL = 'https://www.jioaicloud.com/home'

/** Read by screen readers, not shown (the admin has no Tailwind `sr-only`). */
const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const

function NavLink({ href, id, label }: { href: string; id: string; label: string }) {
  return (
    <a className="nav__link" href={href} id={id} rel="noopener noreferrer" target="_blank">
      <span className="nav__link-label">
        {label} <span aria-hidden="true">↗</span>
        <span style={visuallyHidden}> (opens in a new tab)</span>
      </span>
    </a>
  )
}

const ownFolder = (user: unknown): string | undefined => {
  const link = (user as { jioAiCloudLink?: unknown } | null | undefined)?.jioAiCloudLink
  if (typeof link !== 'string' || !link) return undefined
  try {
    return new URL(link).protocol === 'https:' ? link : undefined
  } catch {
    return undefined
  }
}

/**
 * JioAICloud in the admin side navigation, after the collection groups, for everyone who can open
 * the admin (Super Admin, Panchayat Staff, News Reporters). Uses Payload's own nav-link classes so
 * it looks like the other entries. Opens in a new tab — nothing is embedded, and no NIRNA account
 * details or files are shared with it. When the person's account has a "JioAICloud folder link",
 * "My JioAICloud folder" opens that folder too.
 */
export function JioAICloudLink({ user }: { user?: unknown }) {
  const folder = ownFolder(user)
  return (
    <>
      <NavLink href={JIOAICLOUD_URL} id="nav-jioaicloud" label="JioAICloud" />
      {folder && <NavLink href={folder} id="nav-jioaicloud-folder" label="My JioAICloud folder" />}
    </>
  )
}
