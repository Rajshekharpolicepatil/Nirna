import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

import { safeLocalPath } from '@/utilities/safePath'

/** Turns draft mode off, then returns to `?path=` (a page of this site) or the homepage. */
export async function GET(request: NextRequest): Promise<Response> {
  ;(await draftMode()).disable()
  const path = request.nextUrl.searchParams.get('path')
  redirect(safeLocalPath(path) ?? '/')
}
