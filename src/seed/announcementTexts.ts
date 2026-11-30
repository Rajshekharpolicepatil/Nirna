/**
 * Starting texts for Announcement Texts (Phase 3, Stage 3.5), in both languages. The seed fills
 * only EMPTY fields; editors can change everything in the admin. The Kannada texts are first drafts.
 */
type Texts = Record<string, Record<string, string>>

export const announcementTextsEn: Texts = {
  list: {
    heading: 'Announcements',
    intro: 'Notices from the Gram Panchayat: water supply, electricity, roads, health and safety, and emergency alerts.',
    liveHeading: 'Current announcements',
    archiveHeading: 'Past announcements',
    noLive: 'There are no current announcements.',
    noArchive: 'No past announcements yet.',
    filterCategory: 'Category',
    filterAll: 'All',
    showButton: 'Show',
    pagesLabel: 'Pages',
    previous: 'Previous',
    next: 'Next',
    pageOf: 'Page {page} of {pages}',
  },
  detail: {
    categoryLabel: 'Category',
    publishedLabel: 'Published on',
    expiresLabel: 'Valid until',
    expiredNotice: 'This announcement has expired and is kept here for the record.',
    backToList: 'All announcements',
  },
  categories: {
    general: 'General',
    water: 'Water supply',
    electricity: 'Electricity',
    road: 'Roads',
    healthSafety: 'Health and safety',
    emergency: 'Emergency alert',
  },
  banner: {
    emergencyLabel: 'Emergency',
    issuedBySuperAdmin: 'Issued by the Panchayat administrator',
    issuedByStaff: 'Issued by Panchayat staff',
    readMore: 'Read more',
  },
  home: {
    stripHeading: 'Announcements',
    viewAll: 'All announcements',
  },
}

export const announcementTextsKn: Texts = {
  list: {
    heading: 'ಪ್ರಕಟಣೆಗಳು',
    intro: 'ಗ್ರಾಮ ಪಂಚಾಯಿತಿಯ ಸೂಚನೆಗಳು: ನೀರು ಪೂರೈಕೆ, ವಿದ್ಯುತ್, ರಸ್ತೆ, ಆರೋಗ್ಯ ಮತ್ತು ಸುರಕ್ಷತೆ ಹಾಗೂ ತುರ್ತು ಎಚ್ಚರಿಕೆಗಳು.',
    liveHeading: 'ಪ್ರಸ್ತುತ ಪ್ರಕಟಣೆಗಳು',
    archiveHeading: 'ಹಿಂದಿನ ಪ್ರಕಟಣೆಗಳು',
    noLive: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಪ್ರಕಟಣೆ ಇಲ್ಲ.',
    noArchive: 'ಇನ್ನೂ ಹಿಂದಿನ ಪ್ರಕಟಣೆಗಳಿಲ್ಲ.',
    filterCategory: 'ವರ್ಗ',
    filterAll: 'ಎಲ್ಲಾ',
    showButton: 'ತೋರಿಸಿ',
    pagesLabel: 'ಪುಟಗಳು',
    previous: 'ಹಿಂದಿನ',
    next: 'ಮುಂದಿನ',
    pageOf: 'ಪುಟ {page} / {pages}',
  },
  detail: {
    categoryLabel: 'ವರ್ಗ',
    publishedLabel: 'ಪ್ರಕಟಿಸಿದ ದಿನಾಂಕ',
    expiresLabel: 'ಮಾನ್ಯತೆ ಇರುವವರೆಗೆ',
    expiredNotice: 'ಈ ಪ್ರಕಟಣೆಯ ಅವಧಿ ಮುಗಿದಿದೆ; ದಾಖಲೆಗಾಗಿ ಇಲ್ಲಿ ಇರಿಸಲಾಗಿದೆ.',
    backToList: 'ಎಲ್ಲಾ ಪ್ರಕಟಣೆಗಳು',
  },
  categories: {
    general: 'ಸಾಮಾನ್ಯ',
    water: 'ನೀರು ಪೂರೈಕೆ',
    electricity: 'ವಿದ್ಯುತ್',
    road: 'ರಸ್ತೆ',
    healthSafety: 'ಆರೋಗ್ಯ ಮತ್ತು ಸುರಕ್ಷತೆ',
    emergency: 'ತುರ್ತು ಎಚ್ಚರಿಕೆ',
  },
  banner: {
    emergencyLabel: 'ತುರ್ತು',
    issuedBySuperAdmin: 'ಪಂಚಾಯಿತಿ ಆಡಳಿತಾಧಿಕಾರಿ ಹೊರಡಿಸಿದ್ದು',
    issuedByStaff: 'ಪಂಚಾಯಿತಿ ಸಿಬ್ಬಂದಿ ಹೊರಡಿಸಿದ್ದು',
    readMore: 'ಇನ್ನಷ್ಟು ಓದಿ',
  },
  home: {
    stripHeading: 'ಪ್ರಕಟಣೆಗಳು',
    viewAll: 'ಎಲ್ಲಾ ಪ್ರಕಟಣೆಗಳು',
  },
}
