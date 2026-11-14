import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { isReporter, isSuperAdmin } from '@/access/roles'

import { ReporterDashboardContent } from './ReporterDashboardContent'

/** /admin/reporter — the Reporter Dashboard inside the admin layout (menu, account, language). */
export async function ReporterDashboardView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const user = req.user
  if (!user) redirect('/admin/login')
  // The Super Admin manages all news from the central News area.
  if (!isReporter(user)) redirect(isSuperAdmin(user) ? '/admin/collections/news' : '/admin')

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <ReporterDashboardContent payload={req.payload} user={user} locale={locale?.code ?? 'en'} />
      </Gutter>
    </DefaultTemplate>
  )
}
