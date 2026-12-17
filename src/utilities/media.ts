import type { Media } from '@/payload-types'

export type ResolvedImage = {
  src: string
  alt: string
  /** True when the editor did NOT mark it as a genuine Nirna photo → shown with an "illustrative" label. */
  isIllustrative: boolean
  /** Pixel size of this copy, when known — lets a poster be shown whole, at its own shape. */
  width?: number
  height?: number
  /** The original upload (largest), for the full-screen view and Download. */
  fullSrc?: string
}

type ImageSize = 'thumbnail' | 'card' | 'hero'

/**
 * Turn a populated upload field into what the frontend renders.
 * Returns undefined for missing / unpopulated media so callers fall back to the placeholder.
 */
export function resolveImage(
  media: number | Media | null | undefined,
  size: ImageSize = 'card',
): ResolvedImage | undefined {
  if (!media || typeof media !== 'object') return undefined
  const sized = media.sizes?.[size]?.url ? media.sizes[size] : undefined
  const src = sized?.url || media.url
  if (!src) return undefined
  return {
    src,
    alt: media.alt ?? '',
    isIllustrative: !media.isGenuineNirnaPhoto,
    width: (sized ? sized.width : media.width) ?? undefined,
    height: (sized ? sized.height : media.height) ?? undefined,
    fullSrc: media.url ?? undefined,
  }
}

/** A tidy file name for Download, e.g. "jatra-2026.jpeg" (the page's slug + the upload's extension). */
export function pictureFileName(slug: string, media: number | Media | null | undefined): string {
  const name = media && typeof media === 'object' ? (media.filename ?? '') : ''
  const ext = /\.([a-z0-9]{2,5})$/i.exec(name)?.[1]?.toLowerCase() ?? 'jpg'
  return `${slug}.${ext}`
}
