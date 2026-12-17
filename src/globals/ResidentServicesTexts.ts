import type { GlobalConfig } from 'payload'

import { group, sectionTabs, type Spec, textGlobalCommon } from './AccountTexts'

/**
 * Every word residents see in Resident Services (Phase 2), in Kannada and English, editable here.
 * A separate global because the two account text globals are close to Postgres's limit of about
 * 97 translated texts per global; keep this one under about 90 and start a second one if needed.
 *
 * Grows stage by stage: 2.1 adds the service names and status labels; later stages add the forms,
 * the My Submissions pages and the notices.
 */
export const RESIDENT_SERVICES_TEXT_GROUPS = {
  kinds: [
    ['panchayatFeedback', 'Panchayat feedback'],
    ['projectSuggestion', 'Project suggestion'],
    ['complaint', 'Complaint'],
  ],
  statuses: [
    ['submitted', 'Submitted'],
    ['underReview', 'Under review'],
    ['needsInformation', 'Needs information'],
    ['assigned', 'Assigned'],
    ['inProgress', 'In progress (complaints)'],
    ['beingLookedInto', 'Being looked into (project suggestions)'],
    ['resolved', 'Resolved (complaints)'],
    ['responded', 'Responded (feedback and project suggestions)'],
    ['closed', 'Closed'],
    ['rejected', 'Rejected'],
    ['withdrawn', 'Withdrawn'],
  ],
  // 2.2 — shared by the three services' forms and lists
  common: [
    ['menuFeedback', 'Menu: Panchayat feedback'],
    ['menuProjects', 'Menu: Project suggestions'],
    ['openService', 'Service card: open link'],
    ['categoryLabel', 'Category label'],
    ['categoryChoose', 'Category: "choose one" option'],
    ['titleLabel', 'Title label'],
    ['titleHelp', 'Title help', { long: true }],
    ['descriptionLabel', 'Description label'],
    ['descriptionHelp', 'Description help', { long: true }],
    ['send', 'Send button'],
    ['sending', 'Button while sending'],
    ['sent', 'After sending', { long: true, help: '{reference} = the new reference number' }],
    ['sendAnother', 'Link: send another'],
    ['reference', 'Column: reference'],
    ['submittedOn', 'Column: sent on'],
    ['status', 'Column: status'],
    ['latestResponse', 'Column: latest reply'],
    ['noResponse', 'No reply yet'],
    ['view', 'Link: open'],
    ['empty', 'Nothing sent yet', { long: true }],
    ['notTranslated', 'Shown when text exists only in the other language', { long: true }],
  ],
  feedback: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['formHeading', 'Form heading'],
    ['listHeading', 'My feedback heading'],
    ['noCategories', 'No feedback categories yet', { long: true }],
  ],
  // 2.3 — Development project suggestions (the project is named in words until the Development
  // Projects module exists)
  projects: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['formHeading', 'Form heading'],
    ['listHeading', 'My suggestions heading'],
    ['projectNameLabel', 'Project name label'],
    ['projectNameHelp', 'Project name help', { long: true }],
    ['projectPlaceLabel', 'Place label (optional)'],
    ['issueTypeLabel', '"What is it about?" label'],
    ['issueSuggestion', 'About: a suggestion'],
    ['issueDelay', 'About: a delay'],
    ['issueQuality', 'About: a quality concern'],
    ['issueOther', 'About: another issue'],
  ],
  // The page of one submission (all three services)
  detail: [
    ['backLink', 'Link back'],
    ['sentBy', 'Shown as the sender: you'],
    ['panchayat', 'Shown as the sender: the Panchayat'],
    ['historyHeading', 'History heading'],
    ['statusChanged', 'History: status changed', { help: '{status} = the new status' }],
    ['reopened', 'History: reopened'],
    ['withdrawnEntry', 'History: withdrawn'],
    ['ratedEntry', 'History: rated'],
    ['rejectedHeading', 'Why it was not accepted'],
    ['reasonDuplicate', 'Reason: duplicate'],
    ['reasonAbusive', 'Reason: abusive language'],
    ['reasonNotPanchayat', 'Reason: not about the Panchayat'],
    ['reasonOther', 'Reason: other'],
    ['provideInfoHeading', 'More information: heading'],
    ['provideInfoIntro', 'More information: introduction', { long: true }],
    ['provideInfoLabel', 'More information: field label'],
    ['provideInfoButton', 'More information: send button'],
    ['withdrawHeading', 'Withdraw: heading'],
    ['withdrawIntro', 'Withdraw: introduction', { long: true }],
    ['withdrawReasonLabel', 'Withdraw: reason label (optional)'],
    ['withdrawButton', 'Withdraw button'],
    ['withdrawConfirm', 'Withdraw: "are you sure?"', { long: true }],
  ],
  messages: [
    ['textTooShort', 'Text too short', { long: true }],
    ['textTooLong', 'Text too long', { long: true }],
    ['textFormula', 'Text starts with = + - or @', { long: true }],
    ['categoryInvalid', 'Choose a category', { long: true }],
    ['notAllowed', 'Not possible now', { long: true }],
    ['infoSent', 'Information sent', { long: true }],
    ['withdrawn', 'Withdrawn confirmation', { long: true }],
  ],
} as const satisfies Record<string, readonly Spec[]>

const LABELS: Record<keyof typeof RESIDENT_SERVICES_TEXT_GROUPS, string> = {
  kinds: 'Service names',
  statuses: 'Status labels',
  common: 'Forms and lists (all services)',
  feedback: 'Panchayat feedback page',
  projects: 'Project suggestions page',
  detail: 'One submission’s page',
  messages: 'Messages',
}

export const RESIDENT_SERVICES_GROUPS = Object.keys(RESIDENT_SERVICES_TEXT_GROUPS) as (keyof typeof RESIDENT_SERVICES_TEXT_GROUPS)[]

/**
 * Website notices to residents about their own submissions (in the resident's language). A
 * separate global keeps both under the size limit. {reference} = the submission's reference,
 * {status} = its new status.
 */
export const RESIDENT_SERVICES_NOTICE_GROUPS = {
  notices: [
    ['received', 'Received', { help: '{reference}' }],
    ['statusChanged', 'Status changed', { help: '{reference}, {status}' }],
    ['infoRequested', 'More information requested', { help: '{reference}' }],
    ['replied', 'New reply', { help: '{reference}' }],
    ['resolved', 'Complaint resolved', { help: '{reference}' }],
    ['responded', 'Feedback or suggestion answered', { help: '{reference}' }],
    ['closed', 'Closed', { help: '{reference}' }],
    ['rejected', 'Not accepted', { help: '{reference}' }],
    ['reopened', 'Reopened (confirmation)', { help: '{reference}' }],
    ['openToRead', 'Message under every notice', { long: true }],
  ],
  // Phase 2, Stage 2.6 (D11): the short email copy of three notices (information requested, reply
  // added, resolved / answered). The notice itself is the subject and heading.
  emails: [
    ['greeting', 'Greeting', { help: '{name}' }],
    ['body', 'Text', { long: true }],
    ['button', 'Button'],
    ['note', 'Small print (why they get it)', { long: true }],
    ['settingLabel', 'Settings: email switch'],
  ],
} as const satisfies Record<string, readonly Spec[]>

export const ResidentServicesNotices: GlobalConfig = {
  slug: 'resident-services-notices',
  label: 'Resident Services Notices',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Website notices sent to residents about their own submissions.' },
  fields: sectionTabs([
    group('notices', 'Notices', [...RESIDENT_SERVICES_NOTICE_GROUPS.notices] as Spec[]),
    group('emails', 'Email copies', [...RESIDENT_SERVICES_NOTICE_GROUPS.emails] as Spec[]),
  ]),
}

export const ResidentServicesTexts: GlobalConfig = {
  slug: 'resident-services-texts',
  label: 'Resident Services Texts',
  ...textGlobalCommon,
  admin: {
    ...textGlobalCommon.admin,
    description: 'Wording of Panchayat feedback, project suggestions, complaints and My Submissions.',
  },
  fields: sectionTabs(RESIDENT_SERVICES_GROUPS.map((key) => group(key, LABELS[key], [...RESIDENT_SERVICES_TEXT_GROUPS[key]] as Spec[]))),
}

/**
 * Complaints (Phase 2, Stage 2.4): their own global, so neither text global nears Postgres's limit
 * of about 97 translated texts per global.
 */
export const RESIDENT_COMPLAINTS_TEXT_GROUPS = {
  complaints: [
    ['menu', 'Menu: Complaints'],
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['formHeading', 'Form heading'],
    ['listHeading', 'My complaints heading'],
    ['noCategories', 'No complaint categories yet', { long: true }],
  ],
  rating: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['ratingLabel', 'Rating label'],
    ['ratingChoose', 'Rating: "choose" option'],
    ['star1', '1 star'],
    ['star2', '2 stars'],
    ['star3', '3 stars'],
    ['star4', '4 stars'],
    ['star5', '5 stars'],
    ['outcomeLabel', 'Outcome label'],
    ['outcomeFully', 'Outcome: fully resolved'],
    ['outcomePartially', 'Outcome: partially resolved'],
    ['outcomeNot', 'Outcome: not resolved'],
    ['commentLabel', 'Comment label (optional)'],
    ['button', 'Send rating button'],
    ['done', 'After rating', { long: true }],
    ['yours', 'Your rating (shown afterwards)', { help: '{rating} = 1 to 5' }],
  ],
  reopen: [
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true, help: '{date} = last day it can be reopened' }],
    ['reasonLabel', 'Reason label'],
    ['button', 'Reopen button'],
    ['confirm', '"Are you sure?"', { long: true }],
    ['done', 'After reopening', { long: true }],
  ],
} as const satisfies Record<string, readonly Spec[]>

const COMPLAINT_LABELS: Record<keyof typeof RESIDENT_COMPLAINTS_TEXT_GROUPS, string> = {
  complaints: 'Complaints page',
  rating: 'Rating a resolution',
  reopen: 'Reopening a complaint',
}
export const RESIDENT_COMPLAINTS_GROUPS = Object.keys(RESIDENT_COMPLAINTS_TEXT_GROUPS) as (keyof typeof RESIDENT_COMPLAINTS_TEXT_GROUPS)[]

export const ResidentComplaintsTexts: GlobalConfig = {
  slug: 'resident-complaints-texts',
  label: 'Resident Complaints Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of the complaints pages: sending, rating a resolution and reopening.' },
  fields: sectionTabs(
    RESIDENT_COMPLAINTS_GROUPS.map((key) => group(key, COMPLAINT_LABELS[key], [...RESIDENT_COMPLAINTS_TEXT_GROUPS[key]] as Spec[])),
  ),
}

/**
 * My Submissions and the dashboard's recent list (Phase 2, Stage 2.5): a small global of its own,
 * because Resident Services Texts is near the size limit.
 */
export const RESIDENT_HISTORY_TEXT_GROUPS = {
  history: [
    ['menu', 'Menu: My submissions'],
    ['heading', 'Heading'],
    ['intro', 'Introduction', { long: true }],
    ['filterLabel', 'Filters (read aloud)'],
    ['filterAll', 'Filter: all'],
    ['filterComplaints', 'Filter: complaints'],
    ['filterFeedback', 'Filter: Panchayat feedback'],
    ['filterProjects', 'Filter: project suggestions'],
    ['pagesLabel', 'Pages (read aloud)'],
    ['previous', 'Previous page'],
    ['next', 'Next page'],
    ['pageOf', 'Page counter', { help: '{page} of {pages}' }],
    ['emptyFiltered', 'Nothing of this kind yet', { long: true }],
    ['filterPlaces', 'Filter: place suggestions'],
    ['placeKind', 'Place suggestion (card label)'],
    ['placeNew', 'Place suggestion status: new'],
    ['placeInReview', 'Place suggestion status: in review'],
    ['placeAccepted', 'Place suggestion status: accepted'],
    ['placeRejected', 'Place suggestion status: not used'],
    ['placeNote', 'Place suggestion card note', { long: true }],
    ['recentHeading', 'Dashboard: recent submissions heading'],
    ['seeAll', 'Dashboard: see all link'],
  ],
} as const satisfies Record<string, readonly Spec[]>

export const ResidentHistoryTexts: GlobalConfig = {
  slug: 'resident-history-texts',
  label: 'Resident History Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of My Submissions and the dashboard’s recent submissions.' },
  fields: [group('history', 'My submissions', [...RESIDENT_HISTORY_TEXT_GROUPS.history] as Spec[])],
}
