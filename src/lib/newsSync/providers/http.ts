import type { FetchLike } from '../types'

export const USER_AGENT = 'NIRNA-Digital-Village-NewsReader/1.0'
const MAX_BYTES = 2 * 1024 * 1024

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message)
  }
}

/**
 * GET with a timeout, a size limit, and ONE retry after a pause for temporary failures
 * (rate limit 429, server errors 5xx, network errors). The URL is never put in error messages,
 * because API URLs carry the key.
 */
export async function getText(
  fetchImpl: FetchLike,
  url: string,
  {
    label,
    timeoutMs = 15_000,
    retryDelayMs = 2_000,
  }: { label: string; timeoutMs?: number; retryDelayMs?: number },
): Promise<string> {
  let lastError: ProviderError | undefined
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, retryDelayMs))
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetchImpl(url, {
        signal: controller.signal,
        headers: { 'user-agent': USER_AGENT },
      })
      if (!res.ok) {
        const retryable = res.status === 429 || res.status >= 500
        lastError = new ProviderError(
          `${label}: HTTP ${res.status}${describeStatus(res.status)}`,
          res.status,
          retryable,
        )
        if (!retryable) throw lastError
        continue
      }
      const length = Number(res.headers.get('content-length') ?? 0)
      if (length > MAX_BYTES) throw new ProviderError(`${label}: response too large`)
      const text = await res.text()
      if (text.length > MAX_BYTES) throw new ProviderError(`${label}: response too large`)
      return text
    } catch (err) {
      if (err instanceof ProviderError && !err.retryable) throw err
      lastError =
        err instanceof ProviderError
          ? err
          : new ProviderError(
              `${label}: ${(err as Error)?.name === 'AbortError' ? 'timed out' : 'network error'}`,
              undefined,
              true,
            )
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastError ?? new ProviderError(`${label}: failed`)
}

const describeStatus = (status: number) =>
  status === 401
    ? ' (API key missing or invalid)'
    : status === 403
      ? ' (forbidden — daily quota used up or plan limit)'
      : status === 429
        ? ' (too many requests)'
        : status >= 500
          ? ' (provider error)'
          : ''
