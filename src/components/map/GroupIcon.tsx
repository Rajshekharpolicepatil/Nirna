import { colorFor, iconPath, type MapGroup } from './config'

/** Small category icon in the group's colour (filters, legend, list badges). */
export function GroupIcon({
  group,
  category,
  className = 'size-5',
  colored = true,
}: {
  group: MapGroup
  /** A record's own category, when it has its own icon (church, masjid…). */
  category?: string
  className?: string
  colored?: boolean
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
      className={className}
      style={colored ? { color: colorFor(group, category) } : undefined}
      fill="currentColor"
    >
      <path d={iconPath(group, category)} />
    </svg>
  )
}
