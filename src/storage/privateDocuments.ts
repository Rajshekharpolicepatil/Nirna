import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'
import type { Adapter } from '@payloadcms/plugin-cloud-storage/types'
import { BlobNotFoundError, del, get, put } from '@vercel/blob'
import { APIError, type Config } from 'payload'

/**
 * Private file storage for Phase 3 documents (decision D1): bills, sanction orders, draft minutes,
 * reports. Files go to a PRIVATE Vercel Blob store — nobody can open them by URL — and are only
 * ever served through Payload's own `/api/<collection>/file/<name>` route, which checks the
 * collection's read access first (who may see a document, and only once its record is public).
 *
 * - Token: `PRIVATE_BLOB_READ_WRITE_TOKEN`, from a separate private store (never the public Media
 *   store's `BLOB_READ_WRITE_TOKEN`).
 * - Local development and tests (no token, local database): Payload keeps the files on this
 *   computer's disk, served through the same access-checked route.
 * - Online without the token: uploads to these collections are refused, so a document can never
 *   end up anywhere public by mistake.
 */
export function privateDocumentsStorage({
  collections,
  token,
  online,
}: {
  collections: string[]
  token: string | undefined
  /** True when connected to the online (Neon) database. */
  online: boolean
}) {
  return (config: Config): Config => {
    if (!token) {
      if (!online) return config
      return {
        ...config,
        collections: (config.collections ?? []).map((c) =>
          collections.includes(c.slug)
            ? {
                ...c,
                hooks: {
                  ...c.hooks,
                  beforeChange: [
                    ...(c.hooks?.beforeChange ?? []),
                    ({ req }) => {
                      if (req.file) throw new APIError('Private document storage is not set up yet, so documents cannot be uploaded.', 503, undefined, true)
                    },
                  ],
                },
              }
            : c,
        ),
      }
    }

    const adapter: Adapter = () => ({
      name: 'private-vercel-blob',
      handleUpload: async ({ file, storageFilePath }) => {
        await put(storageFilePath, file.buffer, {
          access: 'private',
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: file.mimeType,
          token,
        })
      },
      handleDelete: async ({ storageFilePath }) => {
        // Private blobs are deleted by pathname with the store's token.
        await del(storageFilePath, { token }).catch((error: unknown) => {
          if (!(error instanceof BlobNotFoundError)) throw error
        })
      },
      // Only reached after Payload's read access allowed this request.
      staticHandler: async (_req, { params: { filename, prefix } }) => {
        const pathname = [prefix, filename].filter(Boolean).join('/')
        const result = await get(pathname, { access: 'private', token, useCache: false }).catch(() => null)
        if (!result || result.statusCode !== 200) return new Response('Not found', { status: 404 })
        return new Response(result.stream, {
          headers: {
            'Content-Type': result.blob.contentType,
            'Content-Length': String(result.blob.size),
            'Content-Disposition': result.blob.contentDisposition,
            // Never stored by shared caches or browsers: access can change (e.g. a record unpublished).
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      },
    })

    return cloudStoragePlugin({
      collections: Object.fromEntries(
        collections.map((slug) => [slug, { adapter, disablePayloadAccessControl: undefined, prefix: slug }]),
      ),
    })({
      ...config,
      collections: (config.collections ?? []).map((c) =>
        collections.includes(c.slug)
          ? { ...c, upload: { ...(typeof c.upload === 'object' ? c.upload : {}), disableLocalStorage: true } }
          : c,
      ),
    })
  }
}
