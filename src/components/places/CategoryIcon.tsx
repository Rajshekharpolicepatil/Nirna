import { MAP_CATEGORY_ICONS, MAP_GROUP_ICONS } from '@/components/map/config'
import { Icon } from '@/components/shared/Icon'

/**
 * Icons used across the Places pages (category tiles, stats panels). Editors pick one of these
 * keys in the CMS; keep `categoryIconOptions` in sync when adding icons.
 */
export const categoryIconOptions = [
  { label: 'Temple', value: 'temples' },
  { label: 'Church', value: 'church' },
  { label: 'Masjid', value: 'masjid' },
  { label: 'Education', value: 'education' },
  { label: 'Healthcare', value: 'healthcare' },
  { label: 'Public facility / building', value: 'facilities' },
  { label: 'People / community', value: 'community' },
  { label: 'Heritage (star)', value: 'heritage' },
  { label: 'Location pin', value: 'location' },
]

export type CategoryIconName = (typeof categoryIconOptions)[number]['value']

const svgPath: Partial<Record<CategoryIconName, string>> = {
  temples: MAP_GROUP_ICONS.temples,
  church: MAP_CATEGORY_ICONS.church,
  masjid: MAP_CATEGORY_ICONS.masjid,
  facilities: MAP_GROUP_ICONS.public,
  heritage: MAP_GROUP_ICONS.other,
}

export function CategoryIcon({
  name,
  className = 'size-8',
}: {
  name: string | null | undefined
  className?: string
}) {
  const path = svgPath[name as CategoryIconName]
  if (path) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden focusable="false" fill="currentColor" className={className}>
        <path d={path} />
      </svg>
    )
  }
  const iconName =
    name === 'education'
      ? 'graduation'
      : name === 'healthcare'
        ? 'medical'
        : name === 'community'
          ? 'users'
          : 'pin'
  return <Icon name={iconName} className={className} />
}
