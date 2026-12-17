import type { GlobalConfig } from 'payload'

import { group, sectionTabs, type Spec, textGlobalCommon } from './AccountTexts'

/**
 * Every word of the public Gram Sabha pages (Phase 3, Stage 3.4), in Kannada and English, editable
 * here. Its own global: Development Texts is close to the ~97 translated texts one global can hold.
 */
export const MEETING_TEXT_GROUPS = {
  list: [
    ['heading', 'Gram Sabha page: heading'],
    ['intro', 'Gram Sabha page: introduction', { long: true }],
    ['upcomingHeading', 'Upcoming meetings'],
    ['pastHeading', 'Past meetings'],
    ['noUpcoming', 'No upcoming meetings', { long: true }],
    ['noPast', 'No past meetings', { long: true }],
    ['filterType', 'Filter: kind of meeting'],
    ['filterAll', 'Filter: all'],
    ['showButton', 'Filter button'],
    ['pagesLabel', 'Pages (read aloud)'],
    ['previous', 'Previous page'],
    ['next', 'Next page'],
    ['pageOf', 'Page counter', { help: '{page}, {pages}' }],
  ],
  detail: [
    ['whenLabel', 'Date and time'],
    ['venueLabel', 'Venue'],
    ['typeLabel', 'Kind of meeting'],
    ['wardLabel', 'Ward'],
    ['statusLabel', 'Status'],
    ['statusNoteLabel', 'Reason (postponed / cancelled)'],
    ['agendaHeading', 'Agenda'],
    ['attendanceHeading', 'Attendance'],
    ['attendeesLabel', 'People present'],
    ['quorumLabel', 'Quorum'],
    ['quorumMet', 'Quorum reached'],
    ['quorumNotMet', 'Quorum not reached'],
    ['membersLabel', 'Panchayat members present', { help: '{present}, {total}' }],
    ['minutesHeading', 'Minutes'],
    ['minutesPending', 'Minutes not yet approved', { long: true }],
    ['resolutionsHeading', 'Resolutions'],
    ['noResolutions', 'No resolutions recorded', { long: true }],
    ['decisionLabel', 'Decision'],
    ['relatedProjectsLabel', 'Related projects'],
    ['documentsHeading', 'Documents'],
    ['download', 'Download (read aloud)'],
    ['backToList', 'Back to all meetings'],
    ['noticePublishedLabel', 'Notice published on'],
  ],
  types: [
    ['gramSabha', 'Gram Sabha'],
    ['wardSabha', 'Ward Sabha'],
    ['panchayatGeneral', 'Panchayat general meeting'],
    ['special', 'Special meeting'],
  ],
  statuses: [
    ['scheduled', 'Scheduled'],
    ['held', 'Held'],
    ['postponed', 'Postponed'],
    ['cancelled', 'Cancelled'],
  ],
  decisions: [
    ['passed', 'Passed'],
    ['rejected', 'Not passed'],
    ['deferred', 'Deferred'],
  ],
  notices: [
    ['scheduled', 'Resident notice: meeting announced', { help: '{meeting}, {date}, {venue}' }],
    ['postponed', 'Resident notice: meeting postponed', { help: '{meeting}, {date}, {venue}' }],
    ['cancelled', 'Resident notice: meeting cancelled', { help: '{meeting}, {date}, {venue}' }],
    ['message', 'Message under the notice', { long: true }],
  ],
  projectPage: [['resolutionsHeading', 'Project page: meeting decisions about this project']],
} as const satisfies Record<string, readonly Spec[]>

export const MEETING_TEXT_GROUP_KEYS = Object.keys(MEETING_TEXT_GROUPS) as (keyof typeof MEETING_TEXT_GROUPS)[]

const LABELS: Record<keyof typeof MEETING_TEXT_GROUPS, string> = {
  list: 'Gram Sabha list page',
  detail: 'Meeting page',
  types: 'Kinds of meeting',
  statuses: 'Meeting statuses',
  decisions: 'Resolution decisions',
  notices: 'Resident notices',
  projectPage: 'Development project page',
}

export const MeetingTexts: GlobalConfig = {
  slug: 'meeting-texts',
  label: 'Meeting Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of the public Gram Sabha and meeting pages, and of the meeting notices to residents.' },
  fields: sectionTabs(MEETING_TEXT_GROUP_KEYS.map((key) => group(key, LABELS[key], [...MEETING_TEXT_GROUPS[key]] as Spec[]))),
}

/** Text key of a value ("panchayat_general" → "panchayatGeneral"). */
export const textKey = (value: string) => value.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
