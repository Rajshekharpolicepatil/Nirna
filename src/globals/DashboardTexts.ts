import type { GlobalConfig } from 'payload'

import { group, type Spec, textGlobalCommon } from './AccountTexts'

/**
 * Every word of the public development dashboard at /development (Phase 3, Stage 3.6), in Kannada
 * and English, editable here. Its own global (Development Texts is close to the ~97 texts limit).
 */
export const DASHBOARD_TEXT_GROUPS = {
  dashboard: [
    ['heading', 'Heading (when there is no CMS page header)'],
    ['intro', 'Introduction (when there is no CMS page header)', { long: true }],
    ['projectsHeading', 'Projects: heading'],
    ['totalProjects', 'Projects: total'],
    ['proposed', 'Projects: proposed'],
    ['approved', 'Projects: approved'],
    ['inProgress', 'Projects: in progress'],
    ['onHold', 'Projects: on hold'],
    ['completed', 'Projects: completed'],
    ['cancelled', 'Projects: cancelled'],
    ['viewProjects', 'Projects: link to all projects'],
    ['noProjectsYet', 'Projects: none published yet', { long: true }],
    ['financeHeading', 'Finances: heading'],
    ['verifiedReceived', 'Finances: funds received (with documents)'],
    ['spent', 'Finances: approved expenditure'],
    ['balance', 'Finances: available balance'],
    ['receivedNote', 'Finances: note under the figures', { long: true, help: '{received}, {verified}' }],
    ['viewFinance', 'Finances: link to the finance page'],
    ['noFinanceYet', 'Finances: no approved entries yet', { long: true }],
    ['updatesHeading', 'Recent project updates: heading'],
    ['noUpdates', 'Recent project updates: none yet', { long: true }],
    ['decisionsHeading', 'Gram Sabha decisions: heading'],
    ['noDecisions', 'Gram Sabha decisions: none yet', { long: true }],
    ['viewMeetings', 'Gram Sabha decisions: link to all meetings'],
    ['announcementsHeading', 'Announcements: heading'],
    ['noAnnouncements', 'Announcements: none at the moment', { long: true }],
    ['viewAnnouncements', 'Announcements: link to all announcements'],
    ['figuresNote', 'Note about where the figures come from', { long: true }],
  ],
} as const satisfies Record<string, readonly Spec[]>

export const DASHBOARD_TEXT_GROUP_KEYS = Object.keys(DASHBOARD_TEXT_GROUPS) as (keyof typeof DASHBOARD_TEXT_GROUPS)[]

export const DashboardTexts: GlobalConfig = {
  slug: 'dashboard-texts',
  label: 'Development Dashboard Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of the public development dashboard (/development).' },
  fields: DASHBOARD_TEXT_GROUP_KEYS.map((key) => group(key, 'Development dashboard', [...DASHBOARD_TEXT_GROUPS[key]] as Spec[])),
}
