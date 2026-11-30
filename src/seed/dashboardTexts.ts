/**
 * Starting texts for the Development Dashboard Texts (Phase 3, Stage 3.6), in both languages. The
 * seed fills only EMPTY fields; editors can change everything in the admin. Kannada: first drafts.
 */
type Texts = Record<string, Record<string, string>>

export const dashboardTextsEn: Texts = {
  dashboard: {
    heading: 'Village Development',
    intro: 'Development works, Panchayat finances, Gram Sabha decisions and announcements at a glance.',
    projectsHeading: 'Development projects',
    totalProjects: 'All projects',
    proposed: 'Proposed',
    approved: 'Approved',
    inProgress: 'In progress',
    onHold: 'On hold',
    completed: 'Completed',
    cancelled: 'Cancelled',
    viewProjects: 'All projects',
    financeHeading: 'Panchayat finances (all years)',
    verifiedReceived: 'Funds received (with documents)',
    spent: 'Approved expenditure',
    balance: 'Available balance',
    receivedNote: 'Funds received in total: {received}, of which {verified} with supporting documents. The balance is received minus spent.',
    viewFinance: 'Finances in detail',
    updatesHeading: 'Recent project updates',
    noUpdates: 'No project updates have been published yet.',
    decisionsHeading: 'Latest Gram Sabha decisions',
    noDecisions: 'No Gram Sabha decisions have been published yet.',
    viewMeetings: 'All meetings',
    announcementsHeading: 'Current announcements',
    noAnnouncements: 'There are no current announcements.',
    viewAnnouncements: 'All announcements',
    figuresNote: 'Every figure counts only published projects, financial entries approved by the Super Admin and approved meeting minutes. Click a figure to see the records behind it.',
  },
}

export const dashboardTextsKn: Texts = {
  dashboard: {
    heading: 'ಗ್ರಾಮಾಭಿವೃದ್ಧಿ',
    intro: 'ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು, ಪಂಚಾಯಿತಿ ಹಣಕಾಸು, ಗ್ರಾಮ ಸಭೆಯ ತೀರ್ಮಾನಗಳು ಮತ್ತು ಪ್ರಕಟಣೆಗಳು ಒಂದೇ ನೋಟದಲ್ಲಿ.',
    projectsHeading: 'ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು',
    totalProjects: 'ಎಲ್ಲಾ ಕಾಮಗಾರಿಗಳು',
    proposed: 'ಪ್ರಸ್ತಾಪಿತ',
    approved: 'ಮಂಜೂರಾದ',
    inProgress: 'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
    onHold: 'ತಡೆಹಿಡಿಯಲಾಗಿದೆ',
    completed: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    cancelled: 'ರದ್ದಾಗಿದೆ',
    viewProjects: 'ಎಲ್ಲಾ ಕಾಮಗಾರಿಗಳು',
    financeHeading: 'ಪಂಚಾಯಿತಿ ಹಣಕಾಸು (ಎಲ್ಲಾ ವರ್ಷಗಳು)',
    verifiedReceived: 'ಬಂದ ಹಣ (ದಾಖಲೆಯೊಂದಿಗೆ)',
    spent: 'ಅನುಮೋದಿತ ಖರ್ಚು',
    balance: 'ಲಭ್ಯ ಉಳಿಕೆ',
    receivedNote: 'ಒಟ್ಟು ಬಂದ ಹಣ: {received}, ಅದರಲ್ಲಿ {verified} ದಾಖಲೆಯೊಂದಿಗೆ. ಉಳಿಕೆ = ಬಂದ ಹಣ − ಖರ್ಚು.',
    viewFinance: 'ಹಣಕಾಸಿನ ವಿವರ',
    updatesHeading: 'ಇತ್ತೀಚಿನ ಕಾಮಗಾರಿ ಪ್ರಗತಿ',
    noUpdates: 'ಇನ್ನೂ ಯಾವುದೇ ಕಾಮಗಾರಿ ಪ್ರಗತಿ ಪ್ರಕಟಿಸಿಲ್ಲ.',
    decisionsHeading: 'ಗ್ರಾಮ ಸಭೆಯ ಇತ್ತೀಚಿನ ತೀರ್ಮಾನಗಳು',
    noDecisions: 'ಇನ್ನೂ ಯಾವುದೇ ಗ್ರಾಮ ಸಭೆಯ ತೀರ್ಮಾನ ಪ್ರಕಟಿಸಿಲ್ಲ.',
    viewMeetings: 'ಎಲ್ಲಾ ಸಭೆಗಳು',
    announcementsHeading: 'ಪ್ರಸ್ತುತ ಪ್ರಕಟಣೆಗಳು',
    noAnnouncements: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಪ್ರಕಟಣೆ ಇಲ್ಲ.',
    viewAnnouncements: 'ಎಲ್ಲಾ ಪ್ರಕಟಣೆಗಳು',
    figuresNote: 'ಪ್ರಕಟಿತ ಕಾಮಗಾರಿಗಳು, ಸೂಪರ್ ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ಹಣಕಾಸು ದಾಖಲೆಗಳು ಮತ್ತು ಅನುಮೋದಿತ ಸಭಾ ನಡಾವಳಿಗಳನ್ನು ಮಾತ್ರ ಎಣಿಸಲಾಗಿದೆ. ಹಿಂದಿನ ದಾಖಲೆಗಳನ್ನು ನೋಡಲು ಅಂಕಿಯನ್ನು ಒತ್ತಿ.',
  },
}
