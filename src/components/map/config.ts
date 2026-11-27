/**
 * Shared map settings (server + client).
 *
 * BASE MAP — free, no API key, no usage limits: OpenFreeMap vector tiles (OpenStreetMap data),
 * drawn inside Leaflet with MapLibre (`@maplibre/maplibre-gl-leaflet`).
 * Without WebGL the map falls back to OpenStreetMap's standard raster tiles, which are fine for
 * a small community site's traffic but not for heavy use (OSM tile usage policy).
 * Both can be swapped via env vars without code changes (requirements §14).
 */
export const baseMap = {
  styleUrl: process.env.NEXT_PUBLIC_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty',
  attribution:
    '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ' +
    '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">&copy; OpenMapTiles</a> ' +
    'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  rasterFallback: {
    url: process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  maxZoom: 19,
}

/**
 * Shown ONLY while the village centre is not verified: an overview of Bidar district, centred on
 * the district headquarters (Bidar city). It is a district view, not a claim about where Nirna is —
 * no marker or coordinates are displayed for it.
 */
export const DISTRICT_OVERVIEW = { center: [17.9104, 77.5199] as [number, number], zoom: 10 }

/** Filter groups shown on the map page, and the Map Location categories each one covers. */
export const MAP_GROUPS = {
  // Places of worship (the filter's label is in the CMS); each category has its own icon below.
  temples: { color: '#e08a1e', categories: ['temple', 'church', 'masjid'] },
  education: {
    color: '#1f6fc4',
    categories: ['school', 'college', 'government-school', 'private-school'],
  },
  healthcare: {
    color: '#d93a3a',
    categories: ['hospital', 'government-hospital', 'private-hospital', 'clinic'],
  },
  // Facility "public-facility" and Place "public" (public place) belong together.
  public: {
    color: '#1f7a4d',
    categories: [
      'bank',
      'bus-stop',
      'public-facility',
      'government-office',
      'other-service',
      'public',
    ],
  },
  // Map Location "landmark" and Place "historical"
  other: { color: '#7b4fd0', categories: ['landmark', 'historical'] },
  // Phase 3 (D14): published development projects with verified coordinates. Shown in filters and
  // the legend only when there are some (its name comes from Development Texts).
  development: { color: '#8b5e34', categories: ['development-project'] },
} as const

export type MapGroup = keyof typeof MAP_GROUPS
export const MAP_GROUP_KEYS = Object.keys(MAP_GROUPS) as MapGroup[]

export const groupForCategory = (category: string): MapGroup =>
  (MAP_GROUP_KEYS.find((g) => (MAP_GROUPS[g].categories as readonly string[]).includes(category)) ??
    'other') as MapGroup

/** 24×24 SVG path data for each group's icon (used in markers, filters, legend and list). */
export const MAP_GROUP_ICONS: Record<MapGroup, string> = {
  // stylised temple tower (gopura)
  temples:
    'M12 2l1.6 3.2h-3.2zM9.5 6.2h5l1.3 3.6H8.2zM7.6 10.8h8.8l1.4 4H6.2zM5 15.8h14v5.7h-4.3v-3.4h-5.4v3.4H5z',
  // graduation cap
  education:
    'M12 3 1 8.5l11 5.5 9-4.5V16h2V8.5zM5.5 12.6V16c0 1.9 2.9 3.5 6.5 3.5s6.5-1.6 6.5-3.5v-3.4L12 15.9z',
  // medical cross in circle
  healthcare: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.5 11.5h-3v3h-3v-3h-3v-3h3v-3h3v3h3z',
  // classical building (bank / public office)
  public: 'M12 2 2 7v2h20V7zM4 10h3v8H4zm6.5 0h3v8h-3zM17 10h3v8h-3zM2 19h20v3H2z',
  // star
  other: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z',
  // construction cone on its base
  development: 'M10.4 2h3.2l1.1 4.5H9.3zM8.8 8.5h6.4l1.1 4.5H7.7zM7.2 15h9.6l1.2 4.5H6zM3 20.5h18V22H3z',
}

/** Groups shown only when they have markers (new groups never change an existing empty map). */
export const OPTIONAL_GROUPS: readonly MapGroup[] = ['development']

/**
 * Icons for single categories that share a group but must look different (places of worship).
 * Any other category uses its group's icon.
 */
export const MAP_CATEGORY_ICONS: Record<string, string> = {
  temple: MAP_GROUP_ICONS.temples,
  // church: building with a cross on the roof and an arched door
  church: 'M11 1h2v2.5h2.5v2H13V8l7 5v9h-6v-5a2 2 0 0 0-4 0v5H4v-9l7-5V5.5H8.5v-2H11z',
  // masjid: crescent, dome, arched door and two minarets
  masjid:
    'M12.3 .6a1.9 1.9 0 1 0 1.7 2.8 1.5 1.5 0 1 1 0-1.9A1.9 1.9 0 0 0 12.3.6zM12 5.2C8.4 6.3 5.8 9 5.8 12.3v.7h12.4v-.7C18.2 9 15.6 6.3 12 5.2zM6 14h12v8h-4v-3.5a2 2 0 0 0-4 0V22H6zM1.5 9.5 2.6 7l1.1 2.5V22H1.5zM20.3 9.5 21.4 7l1.1 2.5V22h-2.2z',
}

/**
 * Colours for single categories inside a group: temples keep the group's orange; a masjid is dark
 * green and a church deep maroon (both distinct from Public facilities' green and Healthcare's red,
 * and dark enough for the white icon).
 */
export const MAP_CATEGORY_COLORS: Record<string, string> = {
  church: '#7a1f3d',
  masjid: '#14532d',
}

/** The colour for a marker: its own category's colour when it has one, else its group's. */
export const colorFor = (group: MapGroup, category?: string) =>
  (category && MAP_CATEGORY_COLORS[category]) || MAP_GROUPS[group].color

/** The icon for a marker: its own category's icon when it has one, else its group's. */
export const iconPath = (group: MapGroup, category?: string) =>
  (category && MAP_CATEGORY_ICONS[category]) || MAP_GROUP_ICONS[group]

/** One marker as the map receives it from the server. */
export type MapPoint = {
  /** Unique across sources, e.g. "place-2", "facility-5", "location-1". */
  id: string
  name: string
  group: MapGroup
  /** The record's own category (e.g. "church"), for its icon. */
  category?: string
  description?: string
  lat: number
  lng: number
  href?: string
  image?: { src: string; alt: string }
  /**
   * The Place / Facility this marker stands for ("place-2", "facility-5"), also when a linked
   * Map Location draws it — used by "View on map" links (`/map?location=place-2`).
   */
  ref?: string
}

/** Straight-line distance in kilometres between two [lat, lng] points (haversine). */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
