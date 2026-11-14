import type { ServerProps } from 'payload'

import { isReporter } from '@/access/roles'

import { ReporterDashboardContent } from './ReporterDashboardContent'

/** Admin home (before the default dashboard): reporters land on their dashboard. */
export async function ReporterHome({ payload, user, locale }: ServerProps) {
  if (!user || !isReporter(user)) return null
  return <ReporterDashboardContent payload={payload} user={user} locale={locale?.code ?? 'en'} />
}
