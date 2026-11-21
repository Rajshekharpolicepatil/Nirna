import crypto from 'node:crypto'

import type { PayloadHandler, SanitizedConfig } from 'payload'

/**
 * Phase 1 (K11): a size limit on direct-to-Blob uploads.
 *
 * Media files go from the browser straight to Vercel Blob (`clientUploads`, payload.config.ts). The
 * browser first asks this site for a short-lived upload token. The storage plugin issues that token
 * with no size limit, so a signed-in account allowed to upload could put a file of any size into the
 * store — the 10 MB limit in `upload.limits` only covers files sent through this server.
 *
 * The plugin has no option for it, so its token endpoint is wrapped here: the token it issues gets
 * `maximumSizeInBytes` (enforced by Vercel Blob itself) and is signed again with the same store
 * token, exactly as `@vercel/blob` signs it (HMAC-SHA256). If anything about the token is not as
 * expected, no token is handed out at all — the upload fails rather than going through unlimited.
 */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const BLOB_CLIENT_UPLOAD_PATH = '/vercel-blob-client-upload-route'

const CLIENT_PREFIX = 'vercel_blob_client_'
const sign = (payload: string, storeToken: string) => crypto.createHmac('sha256', storeToken).update(payload).digest('hex')

/** Returns the same token with a size limit added, or throws if it cannot be read and verified. */
export function capClientToken(clientToken: string, storeToken: string, maxBytes = MAX_UPLOAD_BYTES): string {
  if (!clientToken.startsWith(CLIENT_PREFIX)) throw new Error('Unexpected upload token format')
  const rest = clientToken.slice(CLIENT_PREFIX.length)
  const cut = rest.indexOf('_')
  if (cut < 1) throw new Error('Unexpected upload token format')
  const storeId = rest.slice(0, cut)
  const decoded = Buffer.from(rest.slice(cut + 1), 'base64').toString()
  const dot = decoded.indexOf('.')
  const signature = decoded.slice(0, dot)
  const payload = decoded.slice(dot + 1)
  const expected = sign(payload, storeToken)
  if (dot < 1 || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new Error('Upload token signature does not match')
  }
  const options = JSON.parse(Buffer.from(payload, 'base64').toString()) as { maximumSizeInBytes?: number }
  const current = typeof options.maximumSizeInBytes === 'number' ? options.maximumSizeInBytes : Infinity
  const capped = Buffer.from(JSON.stringify({ ...options, maximumSizeInBytes: Math.min(current, maxBytes) })).toString('base64')
  return `${CLIENT_PREFIX}${storeId}_${Buffer.from(`${sign(capped, storeToken)}.${capped}`).toString('base64')}`
}

/** Wraps the plugin's handler: any token it issues leaves with the size limit. */
export const withUploadSizeLimit =
  (handler: PayloadHandler, storeToken: string): PayloadHandler =>
  async (req) => {
    const res = await handler(req)
    if (!res.ok) return res
    const body = (await res.clone().json().catch(() => null)) as { type?: string; clientToken?: string } | null
    if (body?.type !== 'blob.generate-client-token') return res
    try {
      return Response.json({ ...body, clientToken: capClientToken(String(body.clientToken), storeToken) })
    } catch (err) {
      req.payload.logger.error({ err }, 'Upload token could not be limited; refusing the upload')
      return Response.json({ errors: [{ message: 'The upload could not be started. Please try again.' }] }, { status: 500 })
    }
  }

/** Applied to the finished config (payload.config.ts). Does nothing when Blob uploads are off. */
export function limitBlobUploads(config: SanitizedConfig): SanitizedConfig {
  const storeToken = process.env.BLOB_READ_WRITE_TOKEN
  if (!storeToken || !config.endpoints) return config
  for (const endpoint of config.endpoints) {
    if (endpoint.path === BLOB_CLIENT_UPLOAD_PATH) endpoint.handler = withUploadSizeLimit(endpoint.handler, storeToken)
  }
  return config
}
