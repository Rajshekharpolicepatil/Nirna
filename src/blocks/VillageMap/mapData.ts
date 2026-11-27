import 'server-only'

import { DISTRICT_OVERVIEW, type MapPoint } from '@/components/map/config'
import type { Locale } from '@/i18n/config'
import type { VillageProfile } from '@/payload-types'
import {
  getMapLocations,
  getMapPointRefs,
  getMapProjects,
  getVerifiedFacilities,
  getVerifiedPlaces,
} from '@/utilities/queries'

import { mergeMapPoints, projectMapPoints } from './mergeMapPoints'

/** Map view: the verified village centre, otherwise the Bidar district overview. */
export function mapView(profile: VillageProfile) {
  const lat = profile.mapCenterLatitude
  const lng = profile.mapCenterLongitude
  if (profile.mapCenterVerified && lat != null && lng != null) {
    return { center: [lat, lng] as [number, number], zoom: profile.mapZoom ?? 15, verified: true }
  }
  return { ...DISTRICT_OVERVIEW, verified: false }
}

/** Every marker for the village map (published items with verified coordinates only). */
export async function getMapPoints(locale: Locale): Promise<MapPoint[]> {
  const [locations, places, facilities, projects] = await Promise.all([
    getMapLocations(locale),
    getVerifiedPlaces(locale),
    getVerifiedFacilities(locale),
    getMapProjects(locale, true),
  ])
  return [...mergeMapPoints(locations, places, facilities, locale), ...projectMapPoints(projects as never, locale)]
}

/**
 * Number of markers, for the homepage card: same rules, but lightweight queries (depth 0, only
 * the fields the merge needs) instead of loading every document with its photos.
 */
export async function countMapPoints(locale: Locale): Promise<number> {
  const [{ locations, places, facilities }, projects] = await Promise.all([getMapPointRefs(locale), getMapProjects(locale, false)])
  return mergeMapPoints(locations, places, facilities, locale).length + projectMapPoints(projects as never, locale).length
}

/** "17.4375° N, 77.4986° E" style text, only for a verified centre. */
export function formatCoordinates(
  view: ReturnType<typeof mapView>,
  latLabel: string,
  lngLabel: string,
) {
  if (!view.verified) return undefined
  const [lat, lng] = view.center
  const fmt = (v: number, pos: string, neg: string) =>
    `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`
  return `${latLabel}: ${fmt(lat, 'N', 'S')}  ·  ${lngLabel}: ${fmt(lng, 'E', 'W')}`
}
