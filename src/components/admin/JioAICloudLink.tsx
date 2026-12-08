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

/**
 * JioAICloud in the admin side navigation, after the collection groups, for everyone who can open
 * the admin (Super Admin, Panchayat Staff, News Reporters). Uses Payload's own nav-link classes so
 * it looks like the other entries. Opens the JioAICloud website in a new tab — nothing is
 * embedded, and no NIRNA account details or files are shared with it.
 */
export function JioAICloudLink() {
  return (
    <a className="nav__link" href={JIOAICLOUD_URL} id="nav-jioaicloud" rel="noopener noreferrer" target="_blank">
      <span className="nav__link-label">
        JioAICloud <span aria-hidden="true">↗</span>
        <span style={visuallyHidden}> (opens in a new tab)</span>
      </span>
    </a>
  )
}
