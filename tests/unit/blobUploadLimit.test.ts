// @vitest-environment node
import crypto from 'node:crypto'
import { createRequire } from 'node:module'

import type { PayloadHandler, PayloadRequest, SanitizedConfig } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BLOB_CLIENT_UPLOAD_PATH, capClientToken, limitBlobUploads, MAX_UPLOAD_BYTES, withUploadSizeLimit } from '@/storage/blobUploadLimit'

/**
 * Phase 1, K11: tokens for direct-to-Blob uploads carry a 10 MB limit. Uses the real `@vercel/blob`
 * token function (the one the storage plugin calls) with a MADE-UP store token: nothing is sent to
 * Vercel and no real store is involved.
 */
const pluginRequire = createRequire(createRequire(import.meta.url).resolve('@payloadcms/storage-vercel-blob'))
const { generateClientTokenFromReadWriteToken } = pluginRequire('@vercel/blob/client') as {
  generateClientTokenFromReadWriteToken: (o: Record<string, unknown>) => Promise<string>
}
const STORE_TOKEN = 'vercel_blob_rw_teststore123_notARealSecretOnlyForTests'

/** What Vercel Blob does with a client token: check the signature, then read the options. */
function readAsVercelWould(clientToken: string, storeToken = STORE_TOKEN) {
  const [, , , storeId, encoded] = clientToken.split('_')
  const decoded = Buffer.from(encoded, 'base64').toString()
  const [signature, payload] = [decoded.slice(0, decoded.indexOf('.')), decoded.slice(decoded.indexOf('.') + 1)]
  const valid = crypto.createHmac('sha256', storeToken).update(payload).digest('hex') === signature
  return { storeId, valid, options: JSON.parse(Buffer.from(payload, 'base64').toString()) as Record<string, unknown> }
}

const issued = () =>
  generateClientTokenFromReadWriteToken({ token: STORE_TOKEN, pathname: 'media/photo.jpg', allowedContentTypes: ['image/jpeg'], addRandomSuffix: false })

afterEach(() => vi.restoreAllMocks())

describe('capClientToken', () => {
  it('the plugin’s token has no size limit; the capped one has 10 MB, keeps everything else and still verifies', async () => {
    const original = await issued()
    expect(readAsVercelWould(original).options.maximumSizeInBytes).toBeUndefined()

    const capped = readAsVercelWould(capClientToken(original, STORE_TOKEN))
    expect(capped.valid).toBe(true)
    expect(capped.storeId).toBe('teststore123')
    expect(capped.options).toMatchObject({ pathname: 'media/photo.jpg', allowedContentTypes: ['image/jpeg'], maximumSizeInBytes: MAX_UPLOAD_BYTES })
    expect(capped.options.validUntil).toBe(readAsVercelWould(original).options.validUntil)
  })

  it('never raises a smaller limit that was already there', async () => {
    const small = await generateClientTokenFromReadWriteToken({ token: STORE_TOKEN, pathname: 'x.png', maximumSizeInBytes: 1000 })
    expect(readAsVercelWould(capClientToken(small, STORE_TOKEN)).options.maximumSizeInBytes).toBe(1000)
  })

  it('refuses a token it cannot verify (wrong store token, or not a client token)', async () => {
    expect(() => capClientToken(`${'x'}`, STORE_TOKEN)).toThrow()
    expect(() => capClientToken(`vercel_blob_client_store_${Buffer.from('abc.def').toString('base64')}`, STORE_TOKEN)).toThrow()
    const other = await generateClientTokenFromReadWriteToken({ token: 'vercel_blob_rw_otherstore_otherSecret', pathname: 'x.png' })
    expect(() => capClientToken(other, STORE_TOKEN)).toThrow()
  })
})

describe('the wrapped upload endpoint', () => {
  const req = { payload: { logger: { error: vi.fn() } } } as unknown as PayloadRequest

  it('hands out only capped tokens; other answers pass through', async () => {
    const token = await issued()
    const plugin: PayloadHandler = async () => Response.json({ type: 'blob.generate-client-token', clientToken: token })
    const res = await withUploadSizeLimit(plugin, STORE_TOKEN)(req)
    const body = (await res.json()) as { clientToken: string }
    expect(readAsVercelWould(body.clientToken).options.maximumSizeInBytes).toBe(MAX_UPLOAD_BYTES)

    const receipt: PayloadHandler = async () => Response.json({ filename: 'photo.jpg', pathname: 'media/photo.jpg' })
    expect(await (await withUploadSizeLimit(receipt, STORE_TOKEN)(req)).json()).toEqual({ filename: 'photo.jpg', pathname: 'media/photo.jpg' })
  })

  it('fails closed: no token at all when it cannot be limited', async () => {
    const plugin: PayloadHandler = async () => Response.json({ type: 'blob.generate-client-token', clientToken: 'garbage' })
    const res = await withUploadSizeLimit(plugin, STORE_TOKEN)(req)
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('garbage')
  })

  it('limitBlobUploads wraps only the Blob upload route, and only when a store token is set', () => {
    const handler: PayloadHandler = async () => new Response('ok')
    const config = () =>
      ({ endpoints: [{ path: BLOB_CLIENT_UPLOAD_PATH, method: 'post', handler }, { path: '/other', method: 'get', handler }] }) as unknown as SanitizedConfig
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', '')
    expect(limitBlobUploads(config()).endpoints![0].handler).toBe(handler)
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', STORE_TOKEN)
    const wrapped = limitBlobUploads(config())
    expect(wrapped.endpoints![0].handler).not.toBe(handler)
    expect(wrapped.endpoints![1].handler).toBe(handler)
    vi.unstubAllEnvs()
  })
})
