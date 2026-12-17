import type { GlobalConfig } from 'payload'

import { group, sectionTabs, type Spec, textGlobalCommon } from './AccountTexts'

/**
 * Every word of the public Development pages (Phase 3), in Kannada and English, editable here.
 * Its own global (Postgres allows about 97 translated texts per global). Grows stage by stage.
 */
export const DEVELOPMENT_TEXT_GROUPS = {
  projects: [
    ['heading', 'Projects page: heading'],
    ['intro', 'Projects page: introduction', { long: true }],
    ['searchLabel', 'Search label'],
    ['searchPlaceholder', 'Search placeholder'],
    ['searchButton', 'Search button'],
    ['filterStatus', 'Filter: status'],
    ['filterCategory', 'Filter: category'],
    ['filterYear', 'Filter: financial year'],
    ['filterAll', 'Filter: all'],
    ['empty', 'No projects published yet', { long: true }],
    ['emptyFiltered', 'No projects match the filters', { long: true }],
    ['resultCount', 'Number of projects', { help: '{count}' }],
    ['pagesLabel', 'Pages (read aloud)'],
    ['previous', 'Previous page'],
    ['next', 'Next page'],
    ['pageOf', 'Page counter', { help: '{page}, {pages}' }],
    ['referenceLabel', 'Reference'],
    ['statusLabel', 'Status'],
    ['categoryLabel', 'Category'],
    ['progressLabel', 'Progress'],
    ['estimatedCostLabel', 'Estimated cost'],
    ['approvedBudgetLabel', 'Approved budget'],
    ['fundingLabel', 'Funding source'],
    ['verifiedSource', 'Funding source verified'],
    ['yearLabel', 'Financial year'],
    ['departmentLabel', 'Implementing department'],
    ['agencyLabel', 'Implementing agency'],
    ['locationLabel', 'Location'],
    ['wardLabel', 'Ward'],
    ['startLabel', 'Start date'],
    ['expectedLabel', 'Expected completion'],
    ['completedLabel', 'Completed on'],
    ['notSet', 'Shown when a detail is not given'],
    ['figuresNote', 'Note under money figures', { long: true }],
    ['updatesHeading', 'Progress updates heading'],
    ['noUpdates', 'No updates yet'],
    ['documentsHeading', 'Documents heading'],
    ['download', 'Download link'],
    ['backToList', 'Back to all projects'],
    ['mapHeading', 'Map heading'],
    ['mapGroup', 'Village map: name of the projects group'],
    ['suggestionLinked', 'Resident: your suggestion is linked to a project', { help: '{project}' }],
  ],
  statuses: [
    ['proposed', 'Proposed'],
    ['approved', 'Approved'],
    ['inProgress', 'In progress'],
    ['onHold', 'On hold'],
    ['completed', 'Completed'],
    ['cancelled', 'Cancelled'],
  ],
  categories: [
    ['roads', 'Roads and footpaths'],
    ['water', 'Drinking water'],
    ['sanitation', 'Drainage and sanitation'],
    ['electricity', 'Electricity and street lights'],
    ['buildings', 'Public buildings'],
    ['health', 'Health'],
    ['agriculture', 'Agriculture and irrigation'],
    ['environment', 'Environment and plantation'],
    ['housing', 'Housing'],
    ['other', 'Other'],
  ],
  finance: [
    ['heading', 'Finance page: heading'],
    ['intro', 'Finance page: introduction', { long: true }],
    ['yearLabel', 'Financial year chooser'],
    ['allYears', 'All years'],
    ['showButton', 'Show button'],
    ['bySourceHeading', 'Heading: by funding source'],
    ['sourceCol', 'Column: funding source'],
    ['allocatedCol', 'Column: allocated'],
    ['receivedCol', 'Column: received'],
    ['verifiedCol', 'Column: received with documents'],
    ['spentCol', 'Column: spent'],
    ['balanceCol', 'Column: balance'],
    ['totalRow', 'Row: total'],
    ['byProjectHeading', 'Heading: spending by project'],
    ['projectCol', 'Column: project'],
    ['budgetCol', 'Column: approved budget'],
    ['entriesHeading', 'Heading: approved entries'],
    ['dateCol', 'Column: date'],
    ['typeCol', 'Column: type'],
    ['amountCol', 'Column: amount'],
    ['voucherCol', 'Column: voucher'],
    ['payeeCol', 'Column: paid to'],
    ['documentsCol', 'Column: documents'],
    ['noEntries', 'No approved entries yet', { long: true }],
    ['downloadCsv', 'Download CSV link'],
    ['approvedNote', 'Note: only approved entries are shown', { long: true }],
    ['typeAllocation', 'Type: allocation'],
    ['typeReceipt', 'Type: funds received'],
    ['typeExpenditure', 'Type: expenditure'],
    ['typeReversal', 'Type: reversal'],
    ['projectSpentLabel', 'Project page: approved spending'],
    ['unpublishedProject', 'Project not yet published'],
  ],
  notices: [
    ['projectApproved', 'Resident notice: linked project approved', { help: '{project}' }],
    ['projectCompleted', 'Resident notice: linked project completed', { help: '{project}' }],
    ['projectMessage', 'Message under the notice', { long: true }],
  ],
} as const satisfies Record<string, readonly Spec[]>

export const DEVELOPMENT_TEXT_GROUP_KEYS = Object.keys(DEVELOPMENT_TEXT_GROUPS) as (keyof typeof DEVELOPMENT_TEXT_GROUPS)[]

const LABELS: Record<keyof typeof DEVELOPMENT_TEXT_GROUPS, string> = {
  projects: 'Development projects pages',
  statuses: 'Project statuses',
  categories: 'Project categories',
  finance: 'Finance page',
  notices: 'Resident notices',
}

export const DevelopmentTexts: GlobalConfig = {
  slug: 'development-texts',
  label: 'Development Texts',
  ...textGlobalCommon,
  admin: { ...textGlobalCommon.admin, description: 'Wording of the public Development pages (projects, statuses, categories).' },
  fields: sectionTabs(DEVELOPMENT_TEXT_GROUP_KEYS.map((key) => group(key, LABELS[key], [...DEVELOPMENT_TEXT_GROUPS[key]] as Spec[]))),
}

/** Text key of a project status ("in_progress" → "inProgress"). */
export const statusKey = (status: string) => status.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
