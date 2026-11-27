import { groupForCategory, type MapPoint } from '@/components/map/config'
import { projectPath } from '@/lib/development/paths'
import { projectReference } from '@/lib/development/projects'
import type { Locale } from '@/i18n/config'
import type { Facility, MapLocation, Place } from '@/payload-types'
import { resolveImage } from '@/utilities/media'
import { docPath } from '@/utilities/routes'

/**
 * Pure merge of the three marker sources (no database access, so it is unit-tested directly):
 *  1. Map Locations — extra points; one linked to a Place/Facility replaces that item's marker.
 *  2. Places with VERIFIED coordinates (temples, landmarks…).
 *  3. Facilities with VERIFIED coordinates (schools, hospitals, bank…).
 * Callers pass PUBLISHED documents only; anything without verified coordinates is never plotted.
 */
type Located = {
  latitude?: number | null
  longitude?: number | null
  coordinatesVerified?: boolean | null
}

export const hasVerifiedCoords = (
  doc: Located,
): doc is Located & { latitude: number; longitude: number } =>
  Boolean(doc.coordinatesVerified) && doc.latitude != null && doc.longitude != null

const idOf = (rel: number | { id: number } | null | undefined) =>
  rel == null ? undefined : typeof rel === 'object' ? rel.id : rel

const placeHref = (place: PlaceInput | null, locale: Locale) =>
  place?._status === 'published' && place.slug
    ? docPath('places', place.slug, locale, place.category)
    : undefined

const facilityHref = (facility: FacilityInput | null, locale: Locale) =>
  facility?._status === 'published' && facility.slug
    ? docPath('facilities', facility.slug, locale, facility.category)
    : undefined

const thumbnail = (doc: { images?: Place['images'] } | null) => {
  const photo = resolveImage(doc?.images?.[0], 'thumbnail')
  return photo ? { src: photo.src, alt: photo.alt } : undefined
}

/** Only the fields the merge reads, so lightweight `select` queries can be passed too. */
type Base = Located & { id: number; name?: string | null }
type LocationInput = Base &
  Partial<Pick<MapLocation, 'place' | 'facility' | 'category' | 'description'>>
type PlaceInput = Base &
  Partial<Pick<Place, 'slug' | 'category' | 'summary' | 'images' | '_status'>>
type FacilityInput = Base &
  Partial<Pick<Facility, 'slug' | 'category' | 'summary' | 'images' | '_status'>>

export function mergeMapPoints(
  locations: LocationInput[],
  places: PlaceInput[],
  facilities: FacilityInput[],
  locale: Locale,
): MapPoint[] {
  const coveredPlaces = new Set<number>()
  const coveredFacilities = new Set<number>()
  const points: MapPoint[] = []

  for (const doc of locations) {
    if (!hasVerifiedCoords(doc) || !doc.name) continue
    // Works with populated docs (map page) and bare IDs (homepage count, depth 0).
    const placeId = idOf(doc.place as number | Place | null | undefined)
    const facilityId = idOf(doc.facility as number | Facility | null | undefined)
    if (placeId) coveredPlaces.add(placeId)
    if (facilityId) coveredFacilities.add(facilityId)
    const place = typeof doc.place === 'object' ? (doc.place as Place | null) : null
    const facility = typeof doc.facility === 'object' ? (doc.facility as Facility | null) : null
    const linked = place ?? facility
    points.push({
      id: `location-${doc.id}`,
      name: doc.name,
      group: groupForCategory(doc.category ?? ''),
      category: doc.category ?? undefined,
      description: doc.description ?? linked?.summary ?? undefined,
      lat: doc.latitude,
      lng: doc.longitude,
      href: placeHref(place, locale) ?? facilityHref(facility, locale),
      image: thumbnail(linked),
      ref: placeId ? `place-${placeId}` : facilityId ? `facility-${facilityId}` : undefined,
    })
  }

  for (const place of places) {
    if (coveredPlaces.has(place.id) || !hasVerifiedCoords(place) || !place.name) continue
    points.push({
      id: `place-${place.id}`,
      name: place.name,
      group: groupForCategory(place.category ?? ''),
      category: place.category ?? undefined,
      description: place.summary ?? undefined,
      lat: place.latitude,
      lng: place.longitude,
      href: placeHref(place, locale),
      image: thumbnail(place),
      ref: `place-${place.id}`,
    })
  }

  for (const facility of facilities) {
    if (coveredFacilities.has(facility.id) || !hasVerifiedCoords(facility) || !facility.name) {
      continue
    }
    points.push({
      id: `facility-${facility.id}`,
      name: facility.name,
      group: groupForCategory(facility.category ?? ''),
      category: facility.category ?? undefined,
      description: facility.summary ?? undefined,
      lat: facility.latitude,
      lng: facility.longitude,
      href: facilityHref(facility, locale),
      image: thumbnail(facility),
      ref: `facility-${facility.id}`,
    })
  }

  return points
}

type ProjectInput = Located & {
  id: number
  title?: string | null
  summary?: string | null
  createdAt: string
  _status?: string | null
  coverImage?: Place['images'] extends (infer M)[] | null | undefined ? M | null : never
}

/**
 * Development projects on the map (Phase 3, D14): PUBLISHED projects with VERIFIED coordinates,
 * linked to their public page. Pure, like the merge above.
 */
export function projectMapPoints(projects: ProjectInput[], locale: Locale): MapPoint[] {
  return projects.flatMap((p) =>
    p._status === 'published' && hasVerifiedCoords(p) && p.title
      ? [
          {
            id: `project-${p.id}`,
            name: p.title,
            group: 'development' as const,
            category: 'development-project',
            description: p.summary ?? undefined,
            lat: p.latitude,
            lng: p.longitude,
            href: projectPath(locale, projectReference(p.id, p.createdAt)),
            image: thumbnail(p.coverImage ? { images: [p.coverImage] } : null),
          },
        ]
      : [],
  )
}
