'use client'

import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'

import L from 'leaflet'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  ScaleControl,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet'

import { colorFor, iconPath, type MapGroup, type MapPoint, baseMap } from './config'

export type LeafletMapProps = {
  points: MapPoint[]
  /** Verified village centre, or the district overview when not verified. */
  view: { center: [number, number]; zoom: number; verified: boolean }
  selectedId: string | null
  onSelect: (id: string | null) => void
  viewDetailsLabel: string
  ariaLabel: string
  /** Changes when the container is resized (e.g. full-map mode) so Leaflet re-measures. */
  sizeKey?: string
  interactive?: boolean
  /** A single labelled pin at the centre (About page location card). */
  centerPinLabel?: string
  /** The visitor's own position ("Near me"); only held in the browser, never sent anywhere. */
  userLocation?: [number, number] | null
  /** Show each place's name beside its marker (default on). */
  showLabels?: boolean
  /** Names of single kinds (Temple, Church, Masjid) for the marker's spoken name and details. */
  categoryLabels?: Record<string, string>
  userLocationLabel?: string
}

const iconCache = new Map<string, L.DivIcon>()
const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * Teardrop pin in the group colour with a white icon (the record's own category icon when it has
 * one, e.g. church or masjid), and the place's name beside it so people can tell places apart
 * without opening each one. The name is part of the marker (clicking it opens the same details);
 * it is hidden from screen readers because the marker itself already carries the name.
 */
function pinIcon(group: MapGroup, category: string | undefined, active: boolean, label?: string): L.DivIcon {
  const key = `${group}-${category ?? ''}-${active}-${label ?? ''}`
  const cached = iconCache.get(key)
  if (cached) return cached
  const name = label ? `<span class="nirna-map-label" aria-hidden="true">${escapeHtml(label)}</span>` : ''
  const icon = L.divIcon({
    className: 'nirna-pin-wrapper',
    html: `<span class="nirna-pin${active ? ' is-active' : ''}" style="--pin:${colorFor(group, category)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPath(group, category)}"/></svg></span>${name}`,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    popupAnchor: [0, -40],
  })
  iconCache.set(key, icon)
  return icon
}

/**
 * Names that would cover each other are hidden: the selected place's name first, then the others
 * in list order, each shown only if it does not overlap one already shown. Recomputed after every
 * zoom or move, so more names appear as people zoom in. Markers themselves are never hidden.
 */
function layoutLabels(container: HTMLElement, selectedMarker: HTMLElement | undefined) {
  const labels = Array.from(container.querySelectorAll<HTMLElement>('.nirna-map-label'))
  const selected = selectedMarker?.querySelector<HTMLElement>('.nirna-map-label') ?? null
  const ordered = selected ? [selected, ...labels.filter((l) => l !== selected)] : labels
  const shown: DOMRect[] = []
  const edge = container.getBoundingClientRect().right - 4
  for (const label of ordered) {
    label.classList.remove('is-hidden', 'is-left')
    let box = label.getBoundingClientRect()
    // Near the right edge of the map the name goes on the marker's left, so it is not cut off.
    if (box.right > edge) {
      label.classList.add('is-left')
      box = label.getBoundingClientRect()
    }
    const overlaps = shown.some((r) => box.left < r.right + 4 && box.right + 4 > r.left && box.top < r.bottom + 2 && box.bottom + 2 > r.top)
    if (overlaps) label.classList.add('is-hidden')
    else shown.push(box)
  }
}

const centerIcon = (label: string) =>
  L.divIcon({
    className: 'nirna-pin-wrapper',
    html: `<span class="nirna-pin" style="--pin:#1f5130"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/></svg></span><span class="nirna-pin-label">${label.replace(/[<>&"]/g, '')}</span>`,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
  })

const hasWebGL = () => {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * OpenFreeMap vector base map rendered by MapLibre inside Leaflet. Falls back to OpenStreetMap
 * raster tiles when WebGL is unavailable (old phones, some privacy settings) or MapLibre fails.
 */
function BaseMap() {
  const map = useMap()
  // This component only renders in the browser (the map is loaded with ssr: false).
  const [fallback, setFallback] = useState(() => !hasWebGL())

  useEffect(() => {
    if (fallback) return
    let layer: L.Layer | undefined
    let cancelled = false
    let addedCredit = false
    ;(async () => {
      try {
        await import('@maplibre/maplibre-gl-leaflet')
        if (cancelled) return
        layer = L.maplibreGL({ style: baseMap.styleUrl })
        layer.addTo(map)
        // Required credit (OpenStreetMap ODbL / OpenFreeMap): shown at once, so it is never
        // missing. When the map style later adds its own copy, ours is removed (never doubled).
        map.attributionControl?.addAttribution(baseMap.attribution)
        addedCredit = true
        const dropDuplicate = () => {
          if (cancelled || !addedCredit) return
          const shown = map.attributionControl?.getContainer()?.textContent ?? ''
          if ((shown.match(/openstreetmap/gi) ?? []).length > 1) {
            map.attributionControl?.removeAttribution(baseMap.attribution)
            addedCredit = false
          }
        }
        const gl = (layer as L.MaplibreGL).getMaplibreMap?.()
        if (gl && !gl.loaded()) gl.once('load', () => setTimeout(dropDuplicate, 0))
        else dropDuplicate()
      } catch {
        if (!cancelled) setFallback(true)
      }
    })()
    return () => {
      cancelled = true
      if (layer) {
        map.removeLayer(layer)
        if (addedCredit) map.attributionControl?.removeAttribution(baseMap.attribution)
      }
    }
  }, [map, fallback])

  if (!fallback) return null
  return (
    <TileLayer
      url={baseMap.rasterFallback.url}
      attribution={baseMap.rasterFallback.attribution}
      maxZoom={baseMap.maxZoom}
    />
  )
}

/** Fly to and open the selected marker; fit all markers when there is no verified centre. */
function MapController({
  points,
  selectedId,
  view,
  markers,
  sizeKey,
  userLocation,
}: {
  points: MapPoint[]
  selectedId: string | null
  view: LeafletMapProps['view']
  markers: React.RefObject<Map<string, L.Marker>>
  sizeKey?: string
  userLocation?: [number, number] | null
}) {
  const map = useMap()
  const fitted = useRef(false)

  useEffect(() => {
    if (fitted.current || view.verified || points.length === 0) return
    fitted.current = true
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), {
      padding: [48, 48],
      maxZoom: 16,
    })
  }, [map, points, view.verified])

  useEffect(() => {
    if (selectedId == null) return
    const point = points.find((p) => p.id === selectedId)
    if (!point) return
    // Open after the fly-to: on first load (e.g. /map?location=…) this effect runs before the
    // markers have been added to the map, so opening immediately would do nothing.
    const open = () => markers.current?.get(selectedId)?.openPopup()
    map.once('moveend', open)
    map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 16), { duration: 0.6 })
    return () => {
      map.off('moveend', open)
    }
  }, [map, points, selectedId, markers])

  // "Near me": show the visitor together with the markers (or alone when there are none).
  useEffect(() => {
    if (!userLocation) return
    const bounds = L.latLngBounds([userLocation, ...points.map((p) => [p.lat, p.lng] as [number, number])])
    map.flyToBounds(bounds, { padding: [48, 48], maxZoom: 15, duration: 0.6 })
  }, [map, userLocation, points])

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150)
    return () => clearTimeout(t)
  }, [map, sizeKey])

  // Place names: re-arranged after every zoom or move, and when the markers or selection change.
  useEffect(() => {
    const container = map.getContainer()
    let frame = 0
    const layout = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() =>
        layoutLabels(container, selectedId ? markers.current?.get(selectedId)?.getElement() : undefined),
      )
    }
    layout()
    map.on('zoomend moveend resize', layout)
    return () => {
      cancelAnimationFrame(frame)
      map.off('zoomend moveend resize', layout)
    }
  }, [map, points, selectedId, sizeKey, markers])

  return null
}

export default function LeafletMap({
  points,
  view,
  selectedId,
  onSelect,
  viewDetailsLabel,
  ariaLabel,
  sizeKey,
  interactive = true,
  centerPinLabel,
  userLocation,
  userLocationLabel,
  showLabels = true,
  categoryLabels,
}: LeafletMapProps) {
  const kindOf = (p: MapPoint) => (p.category && categoryLabels?.[p.category]) || ''
  const markers = useRef(new Map<string, L.Marker>())
  const center = useMemo(() => view.center, [view.center])

  return (
    <MapContainer
      center={center}
      zoom={view.zoom}
      scrollWheelZoom={false}
      zoomControl={interactive}
      dragging={interactive}
      doubleClickZoom={interactive}
      touchZoom={interactive}
      keyboard={interactive}
      attributionControl
      className="nirna-map size-full"
      aria-label={ariaLabel}
    >
      <BaseMap />
      {interactive && <ScaleControl position="bottomleft" />}
      <MapController
        points={points}
        selectedId={selectedId}
        view={view}
        markers={markers}
        sizeKey={sizeKey}
        userLocation={userLocation}
      />

      {userLocation && (
        <CircleMarker
          center={userLocation}
          radius={9}
          pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
        >
          {userLocationLabel && <Tooltip direction="top">{userLocationLabel}</Tooltip>}
        </CircleMarker>
      )}

      {centerPinLabel && view.verified && (
        <Marker position={view.center} icon={centerIcon(centerPinLabel)} interactive={false} />
      )}

      {points.map((point) => (
        <Marker
          key={point.id}
          position={[point.lat, point.lng]}
          icon={pinIcon(point.group, point.category, point.id === selectedId, showLabels ? point.name : undefined)}
          // "St Mary's — Church": the kind is part of the marker's name (screen readers, hover).
          title={kindOf(point) ? `${point.name} — ${kindOf(point)}` : point.name}
          alt={kindOf(point) ? `${point.name} — ${kindOf(point)}` : point.name}
          ref={(marker) => {
            if (marker) markers.current.set(point.id, marker)
            else markers.current.delete(point.id)
          }}
          eventHandlers={{ click: () => onSelect(point.id), popupclose: () => onSelect(null) }}
        >
          <Popup className="nirna-popup" closeButton>
            <div className="flex gap-3">
              {point.image && (
                // eslint-disable-next-line @next/next/no-img-element -- Leaflet popups render outside React's image pipeline
                <img
                  src={point.image.src}
                  alt={point.image.alt}
                  className="size-20 shrink-0 rounded-lg object-cover"
                  loading="lazy"
                />
              )}
              <div className="min-w-0">
                <p className="font-heading text-base leading-snug font-bold text-ink">
                  {point.name}
                </p>
                {kindOf(point) && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-ink-muted">
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5" fill="currentColor">
                      <path d={iconPath(point.group, point.category)} />
                    </svg>
                    {kindOf(point)}
                  </p>
                )}
                {point.description && (
                  <p className="mt-1 text-sm text-ink-muted">{point.description}</p>
                )}
                {point.href && (
                  <Link
                    href={point.href}
                    className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                  >
                    {viewDetailsLabel} <span aria-hidden>→</span>
                  </Link>
                )}
              </div>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  )
}
