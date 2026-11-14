/**
 * The public site's origin, without a trailing slash, for canonical links, share images,
 * the sitemap and structured data. One helper so they never disagree about the host.
 */
export const getSiteUrl = (): string => {
  const url =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_SERVER_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL &&
      `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    'http://localhost:3000'
  return url.replace(/\/+$/, '')
}

/** Full URL for a site path (`/kn/about`); full URLs pass through. Spaces etc. are encoded once. */
export const absoluteUrl = (pathOrUrl: string): string => {
  const url = /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : `${getSiteUrl()}${pathOrUrl}`
  try {
    return encodeURI(decodeURI(url))
  } catch {
    return encodeURI(url)
  }
}
