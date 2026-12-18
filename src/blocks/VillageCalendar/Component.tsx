import type { CalendarLabels } from '@/components/calendar/format'
import { UpcomingStrip } from '@/components/calendar/UpcomingStrip'
import { VillageCalendar } from '@/components/calendar/VillageCalendar'
import { Container } from '@/components/shared/Container'
import { localeTags } from '@/i18n/config'
import { todayIst } from '@/lib/calendar/days'
import { CALENDAR_GROUPS, type CalendarGroup } from '@/lib/calendar/kinds'
import { getCalendarItems } from '@/lib/calendar/load'
import type { VillageCalendarBlock as Props } from '@/payload-types'
import { docPath } from '@/utilities/routes'

import type { BlockContext } from '../shared'
import { GROUP_LABELS } from './config'

/** The CMS page that holds the full calendar (/kn/calendar, /en/calendar). */
export const CALENDAR_SLUG = 'calendar'

/** How many coming items the home page strip shows. */
const HOME_COUNT = 4

export async function VillageCalendarBlockComponent({
  block,
  locale,
}: { block: Props } & BlockContext) {
  const items = await getCalendarItems(locale)
  const localeTag = localeTags[locale]
  const serverToday = todayIst()
  const calendarHref = docPath('pages', CALENDAR_SLUG, locale)

  if (block.variant === 'home') {
    return (
      <UpcomingStrip
        items={items}
        serverToday={serverToday}
        localeTag={localeTag}
        count={HOME_COUNT}
        calendarHref={calendarHref}
        heading={block.heading ?? ''}
        linkLabel={block.linkLabel ?? ''}
      />
    )
  }

  const l = block.labels ?? {}
  const g = (block.groups ?? {}) as Partial<Record<CalendarGroup, string | null>>
  const groupNames = Object.fromEntries(
    CALENDAR_GROUPS.map((k) => [k, g[k] || GROUP_LABELS[k]]),
  ) as Record<CalendarGroup, string>
  const labels = Object.fromEntries(
    Object.entries(l).map(([k, v]) => [k, typeof v === 'string' ? v : '']),
  ) as Partial<CalendarLabels>
  const word = (k: keyof CalendarLabels) => labels[k] ?? ''

  return (
    <section className="py-8 sm:py-10">
      <Container className="max-w-3xl">
        <VillageCalendar
          items={items}
          serverToday={serverToday}
          localeTag={localeTag}
          groupNames={groupNames}
          labels={{
            todayLabel: word('todayLabel'),
            nextDaysLabel: word('nextDaysLabel'),
            laterLabel: word('laterLabel'),
            earlierLabel: word('earlierLabel'),
            allLabel: word('allLabel'),
            allDayLabel: word('allDayLabel'),
            daysLabel: word('daysLabel'),
            untilLabel: word('untilLabel'),
            everyLabel: word('everyLabel'),
            monthlyLabel: word('monthlyLabel'),
            postponedLabel: word('postponedLabel'),
            cancelledLabel: word('cancelledLabel'),
            movedLabel: word('movedLabel'),
            addToPhoneLabel: word('addToPhoneLabel'),
            shareLabel: word('shareLabel'),
            detailsLabel: word('detailsLabel'),
            closeLabel: word('closeLabel'),
            prevWeekLabel: word('prevWeekLabel'),
            nextWeekLabel: word('nextWeekLabel'),
            emptyText: word('emptyText'),
          }}
        />
      </Container>
    </section>
  )
}
