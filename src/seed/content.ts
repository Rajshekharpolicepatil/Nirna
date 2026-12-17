/**
 * Initial CMS content, in Kannada (kn) and English (en).
 *
 * Contents: the approved homepage copy (Version 2 design), menu/footer labels, and the project
 * owner's initial village figures from the requirements document (§1.2) — NOT verified census data.
 * It deliberately contains NO news, coordinates, contact details, photos or financial figures.
 *
 * TODO(review): a native Kannada speaker should review every `kn` string; temple spellings need
 * owner confirmation (§23 item 5).
 */
import type { Locale } from '../i18n/config'
import { EVENT_PAGE_LABELS } from './updates/eventPage'

export type L = Record<Locale, string>

const customLink = (url: string, label: L) => ({ url, label })

export const siteSettings = {
  siteName: { kn: 'ನಿರ್ಣಾ ಡಿಜಿಟಲ್ ಗ್ರಾಮ', en: 'NIRNA Digital Village' },
  siteDescription: {
    kn: 'ನಮ್ಮ ಗ್ರಾಮವನ್ನು ಅನ್ವೇಷಿಸಿ, ನಮ್ಮ ಪರಂಪರೆಯನ್ನು ತಿಳಿಯಿರಿ ಮತ್ತು ಬೆಳೆಯುತ್ತಿರುವ ನಮ್ಮ ಸಮುದಾಯದ ಭಾಗವಾಗಿರಿ.',
    en: 'Explore our village, discover our heritage, and be part of our growing community.',
  },
  logoTitle: 'NIRNA',
  logoSubtitle: { kn: 'ಡಿಜಿಟಲ್ ಗ್ರಾಮ', en: 'Digital Village' },
}

export const navItems = [
  customLink('/', { kn: 'ಮುಖಪುಟ', en: 'Home' }),
  customLink('/about', { kn: 'ನಮ್ಮ ಬಗ್ಗೆ', en: 'About' }),
  customLink('/places', { kn: 'ಸ್ಥಳಗಳು', en: 'Places' }),
  customLink('/services', { kn: 'ಸೇವೆಗಳು', en: 'Services' }),
  customLink('/map', { kn: 'ಗ್ರಾಮ ನಕ್ಷೆ', en: 'Village Map' }),
  customLink('/news', { kn: 'ಸುದ್ದಿ', en: 'News' }),
  customLink('/development', { kn: 'ಅಭಿವೃದ್ಧಿ', en: 'Development' }),
  customLink('/contact', { kn: 'ಸಂಪರ್ಕ', en: 'Contact' }),
]

export const footer = {
  columns: [
    {
      title: { kn: 'ತ್ವರಿತ ಕೊಂಡಿಗಳು', en: 'Quick Links' },
      links: [
        customLink('/about', { kn: 'ನಮ್ಮ ಬಗ್ಗೆ', en: 'About' }),
        customLink('/places', { kn: 'ಸ್ಥಳಗಳು', en: 'Places' }),
        customLink('/news', { kn: 'ಸುದ್ದಿ', en: 'News' }),
        customLink('/development', { kn: 'ಅಭಿವೃದ್ಧಿ', en: 'Development' }),
        customLink('/contact', { kn: 'ಸಂಪರ್ಕ', en: 'Contact' }),
      ],
    },
    {
      title: { kn: 'ಸೇವೆಗಳು', en: 'Services' },
      links: [
        customLink('/education', { kn: 'ಶಿಕ್ಷಣ', en: 'Education' }),
        customLink('/healthcare', { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' }),
        customLink('/map', { kn: 'ಗ್ರಾಮ ನಕ್ಷೆ', en: 'Village Map' }),
        customLink('/complaints', { kn: 'ದೂರುಗಳು', en: 'Complaints' }),
      ],
    },
    {
      title: { kn: 'ಮಾಹಿತಿ', en: 'Information' },
      links: [
        customLink('/privacy', { kn: 'ಗೌಪ್ಯತಾ ನೀತಿ', en: 'Privacy Policy' }),
        customLink('/terms', { kn: 'ಬಳಕೆಯ ನಿಯಮಗಳು', en: 'Terms of Use' }),
        customLink('/disclaimer', { kn: 'ಹಕ್ಕು ನಿರಾಕರಣೆ', en: 'Disclaimer' }),
      ],
    },
  ],
  disclaimer: {
    kn: 'ನಿರ್ಣಾ ಡಿಜಿಟಲ್ ಗ್ರಾಮವು ಸ್ವತಂತ್ರವಾಗಿ ನಡೆಸಲಾಗುವ ಗ್ರಾಮ ಮಾಹಿತಿ ವೇದಿಕೆಯಾಗಿದೆ. ಇದು ಅಧಿಕೃತ ಗ್ರಾಮ ಪಂಚಾಯಿತಿ ಅಥವಾ ಸರ್ಕಾರಿ ಜಾಲತಾಣವಲ್ಲ.',
    en: 'NIRNA Digital Village is an independently operated village information platform. It is not an official Gram Panchayat or government website.',
  },
  copyright: { kn: '© {year} ನಿರ್ಣಾ ಡಿಜಿಟಲ್ ಗ್ರಾಮ', en: '© {year} NIRNA Digital Village' },
}

/** Owner-provided initial figures (requirements §1.2). */
export const villageProfile = {
  localized: {
    name: { kn: 'ನಿರ್ಣಾ', en: 'Nirna' },
    shortDescription: {
      kn: 'ನಿರ್ಣಾ ಕರ್ನಾಟಕದ ಬೀದರ್ ಜಿಲ್ಲೆಯ ಒಂದು ಗ್ರಾಮವಾಗಿದ್ದು, ಕೃಷಿ, ದೇವಾಲಯಗಳು ಮತ್ತು ಐತಿಹಾಸಿಕ ಪರಂಪರೆಗೆ ಹೆಸರುವಾಸಿಯಾಗಿದೆ.',
      en: 'NIRNA is a village in Bidar district, Karnataka, known for its agriculture, temples and historical heritage.',
    },
    district: { kn: 'ಬೀದರ್ ಜಿಲ್ಲೆ', en: 'Bidar District' },
    state: { kn: 'ಕರ್ನಾಟಕ', en: 'Karnataka' },
    country: { kn: 'ಭಾರತ', en: 'India' },
  },
  shared: {
    population: 9415,
    malePopulation: 4780,
    femalePopulation: 4635,
    households: 1678,
    figuresSource:
      'Initial figures provided by the project owner (requirements document). Not verified census data.',
    governmentSchools: 5,
    privateSchools: 4,
    colleges: 1,
    governmentHospitals: 1,
    privateHospitalsAndClinics: 6,
    countsAreApproximate: true,
    contactVerified: false,
  },
}

/** Temples named by the owner (§1.2). Spellings pending confirmation; no photos or coordinates. */
export const places = [
  { slug: 'basaweshwara-temple', name: { kn: 'ಬಸವೇಶ್ವರ ದೇವಸ್ಥಾನ', en: 'Basaweshwara Temple' } },
  { slug: 'hanuman-temple', name: { kn: 'ಹನುಮಾನ್ ದೇವಸ್ಥಾನ', en: 'Hanuman Temple' } },
  {
    slug: 'bhuvaneshwari-devi-temple',
    name: { kn: 'ಭುವನೇಶ್ವರಿ ದೇವಿ ದೇವಸ್ಥಾನ', en: 'Bhuvaneshwari Devi Temple' },
  },
  {
    slug: 'hemareddy-mallamma-temple',
    name: { kn: 'ಹೇಮರೆಡ್ಡಿ ಮಲ್ಲಮ್ಮ ದೇವಸ್ಥಾನ', en: 'Hemareddy Mallamma Temple' },
  },
].map((place, i) => ({
  ...place,
  category: 'temple' as const,
  featured: true,
  sortOrder: (i + 1) * 10,
  verificationStatus: 'unverified' as const,
  source:
    'Named by the project owner in the requirements document. Official spelling to be confirmed.',
}))

/** Initial complaint categories (§11.11). */
export const complaintCategories: L[] = [
  { kn: 'ರಸ್ತೆ ಹಾನಿ', en: 'Road damage' },
  { kn: 'ಕಸ ಸಂಗ್ರಹಣೆ', en: 'Garbage collection' },
  { kn: 'ನೀರು ಪೂರೈಕೆ', en: 'Water supply' },
  { kn: 'ಬೀದಿ ದೀಪಗಳು', en: 'Streetlights' },
  { kn: 'ಚರಂಡಿ', en: 'Drainage' },
  { kn: 'ಇತರ ಸಾರ್ವಜನಿಕ ಮೂಲಸೌಕರ್ಯ', en: 'Other public infrastructure' },
]

/** Header → "Resident sign-in button" labels. */
export const headerAccount: Record<
  Locale,
  { signIn: string; register: string; myAccount: string; unread: string }
> = {
  kn: {
    signIn: 'ಲಾಗಿನ್',
    register: 'ಖಾತೆ ತೆರೆಯಿರಿ',
    myAccount: 'ನನ್ನ ಖಾತೆ',
    unread: '{count} ಓದದ ಸೂಚನೆಗಳು',
  },
  en: {
    signIn: 'Sign in',
    register: 'Create account',
    myAccount: 'My account',
    unread: '{count} unread notices',
  },
}

/** Home page "Resident services": what a free resident account gives (true of the site today). */
export const residentServicesBlock = {
  blockType: 'residentServices' as const,
  localized: {
    heading: { kn: 'ಗ್ರಾಮ ಪೋರ್ಟಲ್‌ಗೆ ಸೇರಿ', en: 'Join the village portal' },
    text: {
      kn: 'ನಿಮ್ಮ ಉಚಿತ ನಿವಾಸಿ ಖಾತೆಯ ಮೂಲಕ ದೂರು ಸಲ್ಲಿಸಿ, ಪಂಚಾಯಿತಿಗೆ ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ, ಯೋಜನೆಗಳನ್ನು ಸೂಚಿಸಿ, ಸೂಚನೆಗಳು ಮತ್ತು ತುರ್ತು ಎಚ್ಚರಿಕೆಗಳನ್ನು ಪಡೆಯಿರಿ ಹಾಗೂ ನಿಮ್ಮ ಸಲ್ಲಿಕೆಗಳ ಸ್ಥಿತಿಯನ್ನು ನೋಡಿ.',
      en: 'Use your free resident account to submit complaints, share feedback with the Panchayat, suggest projects, receive notices and emergency alerts, and track your submissions.',
    },
    registerLabel: { kn: 'ಉಚಿತ ಖಾತೆ ತೆರೆಯಿರಿ', en: 'Create free account' },
    signInLabel: { kn: 'ಲಾಗಿನ್', en: 'Sign in' },
    accountLabel: { kn: 'ನನ್ನ ಖಾತೆ ತೆರೆಯಿರಿ', en: 'Open my account' },
    comingSoonLabel: { kn: 'ಶೀಘ್ರದಲ್ಲೇ', en: 'Coming soon' },
  },
  rows: {
    items: [
      {
        shared: { icon: 'bell', comingSoon: false, service: 'notifications' },
        localized: {
          title: { kn: 'ಸೂಚನೆಗಳು ಮತ್ತು ಎಚ್ಚರಿಕೆಗಳು', en: 'Notices and alerts' },
          description: {
            kn: 'ಗ್ರಾಮ ಸಭೆ, ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು ಮತ್ತು ತುರ್ತು ಎಚ್ಚರಿಕೆಗಳು ನಿಮ್ಮ ಖಾತೆಗೆ.',
            en: 'Gram Sabha meetings, government schemes and emergency alerts, in your account.',
          },
        },
      },
      {
        shared: { icon: 'alert', comingSoon: false, service: 'complaints' },
        localized: {
          title: { kn: 'ದೂರುಗಳು', en: 'Complaints' },
          description: {
            kn: 'ಸಮಸ್ಯೆಗಳನ್ನು ತಿಳಿಸಿ ಮತ್ತು ಅವುಗಳ ಪ್ರಗತಿಯನ್ನು ನೋಡಿ.',
            en: 'Report problems and follow their progress.',
          },
        },
      },
      {
        shared: { icon: 'idea', comingSoon: false, service: 'feedback' },
        localized: {
          title: { kn: 'ಅಭಿಪ್ರಾಯ ಮತ್ತು ಸಲಹೆಗಳು', en: 'Feedback and ideas' },
          description: {
            kn: 'ಪಂಚಾಯಿತಿಗೆ ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ, ಯೋಜನೆಗಳನ್ನು ಸೂಚಿಸಿ.',
            en: 'Share feedback with the Panchayat and suggest projects.',
          },
        },
      },
    ],
  },
}

/** Homepage blocks, in the approved Version 2 order. */
export const homePage = {
  slug: 'home',
  title: { kn: 'ಮುಖಪುಟ', en: 'Home' },
  blocks: [
    {
      blockType: 'hero' as const,
      shared: {
        kannadaHeadline: 'ನಮ್ಮ ನಿರ್ಣಾ ಗ್ರಾಮಕ್ಕೆ ಸ್ವಾಗತ',
        englishHeadline: 'Welcome to NIRNA',
      },
      localized: { subtitle: siteSettings.siteDescription },
      cta: customLink('/about', { kn: 'ಇನ್ನಷ್ಟು ತಿಳಿಯಿರಿ', en: 'Know More' }),
    },
    {
      blockType: 'villageStats' as const,
      localized: {
        regionLabel: { kn: 'ಗ್ರಾಮದ ಒಂದು ನೋಟ', en: 'Village at a glance' },
        populationLabel: { kn: 'ಒಟ್ಟು ಜನಸಂಖ್ಯೆ', en: 'Total Population' },
        maleLabel: { kn: 'ಪುರುಷರು', en: 'Male' },
        femaleLabel: { kn: 'ಮಹಿಳೆಯರು', en: 'Female' },
        householdsLabel: { kn: 'ಕುಟುಂಬಗಳು', en: 'Households' },
      },
    },
    residentServicesBlock,
    {
      blockType: 'about' as const,
      localized: { heading: { kn: 'ನಿರ್ಣಾದ ಬಗ್ಗೆ', en: 'About Nirna' } },
      cta: customLink('/about', { kn: 'ಇನ್ನಷ್ಟು ತಿಳಿಯಿರಿ', en: 'Learn More' }),
    },
    {
      blockType: 'explorePlaces' as const,
      shared: { populateBy: 'featured' as const, limit: 4, showOtherLanguageName: true },
      localized: {
        heading: { kn: 'ನಿರ್ಣಾವನ್ನು ಅನ್ವೇಷಿಸಿ', en: 'Explore Nirna' },
        subheading: {
          kn: 'ನಮ್ಮ ದೇವಾಲಯಗಳು, ಪರಂಪರೆ ಮತ್ತು ಹೆಗ್ಗುರುತುಗಳನ್ನು ತಿಳಿಯಿರಿ',
          en: 'Discover our temples, heritage and landmarks',
        },
        emptyText: {
          kn: 'ಪ್ರಕಟಿಸಿದ ನಂತರ ಸ್ಥಳಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Places will appear here once they are published.',
        },
      },
      viewAll: customLink('/places', { kn: 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ', en: 'View All' }),
    },
    {
      blockType: 'mapPreview' as const,
      localized: {
        heading: { kn: 'ಸಂವಾದಾತ್ಮಕ ಗ್ರಾಮ ನಕ್ಷೆ', en: 'Interactive Village Map' },
        subheading: {
          kn: 'ಪ್ರಮುಖ ಸ್ಥಳಗಳು ಮತ್ತು ಸೇವೆಗಳನ್ನು ಹುಡುಕಿ',
          en: 'Find important places and services',
        },
        pendingText: {
          kn: 'ಪರಿಶೀಲನೆಯ ನಂತರ ಸ್ಥಳಗಳನ್ನು ಸೇರಿಸಲಾಗುವುದು',
          en: 'Locations will be added after verification',
        },
        availableText: { kn: 'ನಕ್ಷೆಯಲ್ಲಿ {count} ಸ್ಥಳಗಳು', en: '{count} locations on the map' },
      },
      cta: customLink('/map', { kn: 'ನಕ್ಷೆ ನೋಡಿ', en: 'View Map' }),
    },
    {
      blockType: 'educationHealth' as const,
      localized: {
        heading: { kn: 'ಶಿಕ್ಷಣ ಮತ್ತು ಆರೋಗ್ಯ', en: 'Education & Healthcare' },
        subheading: {
          kn: 'ಎಲ್ಲರಿಗೂ ಗುಣಮಟ್ಟದ ಶಿಕ್ಷಣ ಮತ್ತು ಉತ್ತಮ ಆರೋಗ್ಯ',
          en: 'Quality Education and Better Health for All',
        },
        schoolsLabel: { kn: 'ಶಾಲೆಗಳು', en: 'Schools' },
        collegeLabel: { kn: 'ಕಾಲೇಜು', en: 'College' },
        hospitalsLabel: { kn: 'ಆಸ್ಪತ್ರೆಗಳು / ಚಿಕಿತ್ಸಾಲಯಗಳು', en: 'Hospitals / Clinics' },
        governmentLabel: { kn: 'ಸರ್ಕಾರಿ', en: 'Govt' },
        privateLabel: { kn: 'ಖಾಸಗಿ', en: 'Private' },
      },
      cta: customLink('/services', { kn: 'ಸೇವೆಗಳನ್ನು ನೋಡಿ', en: 'Explore Services' }),
    },
    {
      blockType: 'latestNews' as const,
      shared: { limit: 3 },
      localized: {
        heading: { kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿ ಮತ್ತು ಪ್ರಕಟಣೆಗಳು', en: 'Latest News & Announcements' },
        subheading: { kn: 'ಗ್ರಾಮದ ಸುದ್ದಿಗಳ ಬಗ್ಗೆ ತಿಳಿದಿರಿ', en: 'Stay updated with village news' },
        emptyText: {
          kn: 'ಇನ್ನೂ ಯಾವುದೇ ಪ್ರಕಟಣೆಗಳಿಲ್ಲ. ಪರಿಶೀಲಿಸಿದ ಗ್ರಾಮದ ಸುದ್ದಿಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'No announcements yet. Verified village news will appear here.',
        },
      },
      cta: customLink('/news', { kn: 'ಎಲ್ಲವನ್ನೂ ನೋಡಿ', en: 'View All' }),
    },
    {
      blockType: 'developmentPreview' as const,
      localized: {
        heading: { kn: 'ಅಭಿವೃದ್ಧಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', en: 'Development Dashboard' },
        subheading: {
          kn: 'ಗ್ರಾಮದ ಅಭಿವೃದ್ಧಿ ಮತ್ತು ಪರಿಶೀಲಿಸಿದ ಹಣಕಾಸು ಮಾಹಿತಿಯನ್ನು ನೋಡಿ',
          en: 'Track village development and verified financial information',
        },
      },
      cta: customLink('/development', { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' }),
    },
  ],
}

/**
 * Development page (Stage 3.0, bug B4): the menu's "Development" link and the homepage's
 * "View Details" pointed at a page that did not exist. Until the Phase 3 dashboard (Stage 3.6)
 * replaces it, this CMS page says honestly that nothing is published yet — no figures, no claims.
 */
/**
 * Services (December 2026): the entry point to the resident services, at /services (the "Services"
 * menu item). Signed-out visitors see Create account / Sign in; each card opens its resident page,
 * which asks for sign-in first. New Kannada wording is a first draft for editorial review.
 */
export const servicesPage = {
  slug: 'services',
  title: { kn: 'ನಿವಾಸಿ ಸೇವೆಗಳು', en: 'Resident services' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: false },
      localized: {
        title: { kn: 'ನಿವಾಸಿ ಸೇವೆಗಳು', en: 'Resident services' },
        subtitle: {
          kn: 'ದೂರುಗಳು, ಪಂಚಾಯಿತಿಗೆ ಅಭಿಪ್ರಾಯ, ಯೋಜನಾ ಸಲಹೆಗಳು, ಸೂಚನೆಗಳು ಮತ್ತು ನಿಮ್ಮ ಸಲ್ಲಿಕೆಗಳು — ಉಚಿತ ನಿವಾಸಿ ಖಾತೆಯೊಂದಿಗೆ.',
          en: 'Complaints, feedback to the Panchayat, project suggestions, notices and your submissions — with a free resident account.',
        },
        breadcrumbLabel: { kn: 'ಸೇವೆಗಳು', en: 'Services' },
      },
    },
    {
      blockType: 'residentServices' as const,
      localized: {
        heading: { kn: 'ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಏನು ಮಾಡಬಹುದು', en: 'What you can do with your account' },
        text: {
          kn: 'ಒಂದು ಸೇವೆಯನ್ನು ತೆರೆಯಲು ಅದನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಲಾಗಿನ್ ಆಗಿಲ್ಲದಿದ್ದರೆ ಮೊದಲು ಲಾಗಿನ್ ಆಗಲು ಕೇಳಲಾಗುತ್ತದೆ; ಖಾತೆ ಇಲ್ಲದಿದ್ದರೆ ಉಚಿತವಾಗಿ ತೆರೆಯಿರಿ.',
          en: 'Choose a service to open it. If you are not signed in, you will be asked to sign in first; if you have no account yet, create one for free.',
        },
        registerLabel: { kn: 'ಉಚಿತ ಖಾತೆ ತೆರೆಯಿರಿ', en: 'Create free account' },
        signInLabel: { kn: 'ಲಾಗಿನ್', en: 'Sign in' },
        accountLabel: { kn: 'ನನ್ನ ಖಾತೆ ತೆರೆಯಿರಿ', en: 'Open my account' },
        comingSoonLabel: { kn: 'ಶೀಘ್ರದಲ್ಲೇ', en: 'Coming soon' },
      },
      rows: {
        items: [
          {
            shared: { icon: 'alert', comingSoon: false, service: 'complaints' },
            localized: {
              title: { kn: 'ದೂರುಗಳು', en: 'Complaints' },
              description: {
                kn: 'ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ; ಸಂಬಂಧಿತ ವಿಭಾಗಕ್ಕೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ಪ್ರಗತಿಯನ್ನು ನೋಡಬಹುದು.',
                en: 'Report a problem; it goes to the right department and you can follow its progress.',
              },
            },
          },
          {
            shared: { icon: 'chat', comingSoon: false, service: 'feedback' },
            localized: {
              title: { kn: 'ಪಂಚಾಯಿತಿಗೆ ಅಭಿಪ್ರಾಯ', en: 'Panchayat feedback' },
              description: {
                kn: 'ಪಂಚಾಯಿತಿಯ ಕೆಲಸದ ಬಗ್ಗೆ ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ತಿಳಿಸಿ.',
                en: 'Tell the Panchayat what is working well and what needs attention.',
              },
            },
          },
          {
            shared: { icon: 'idea', comingSoon: false, service: 'projectSuggestions' },
            localized: {
              title: { kn: 'ಯೋಜನಾ ಸಲಹೆಗಳು', en: 'Project suggestions' },
              description: {
                kn: 'ಗ್ರಾಮಕ್ಕೆ ಬೇಕಾದ ಕಾಮಗಾರಿಗಳನ್ನು ಸೂಚಿಸಿ.',
                en: 'Suggest works the village needs.',
              },
            },
          },
          {
            shared: { icon: 'bell', comingSoon: false, service: 'notifications' },
            localized: {
              title: { kn: 'ಸೂಚನೆಗಳು', en: 'Notices' },
              description: {
                kn: 'ಗ್ರಾಮ ಸಭೆ, ಪ್ರಕಟಣೆಗಳು ಮತ್ತು ತುರ್ತು ಎಚ್ಚರಿಕೆಗಳು ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ.',
                en: 'Gram Sabha meetings, announcements and emergency alerts, in your account.',
              },
            },
          },
          {
            shared: { icon: 'megaphone', comingSoon: false, service: 'submissions' },
            localized: {
              title: { kn: 'ನನ್ನ ಸಲ್ಲಿಕೆಗಳು', en: 'My submissions' },
              description: {
                kn: 'ನೀವು ಕಳುಹಿಸಿದ ದೂರು, ಅಭಿಪ್ರಾಯ ಮತ್ತು ಸಲಹೆಗಳ ಸ್ಥಿತಿ.',
                en: 'The status of the complaints, feedback and suggestions you have sent.',
              },
            },
          },
        ],
      },
    },
  ],
}

export const developmentPage = {
  slug: 'development',
  title: { kn: 'ಗ್ರಾಮಾಭಿವೃದ್ಧಿ', en: 'Village Development' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: false },
      localized: {
        title: { kn: 'ಗ್ರಾಮಾಭಿವೃದ್ಧಿ', en: 'Village Development' },
        subtitle: {
          kn: 'ಅಭಿವೃದ್ಧಿ ಕಾಮಗಾರಿಗಳು, ಪಂಚಾಯಿತಿ ಹಣಕಾಸು, ಗ್ರಾಮ ಸಭೆಗಳು ಮತ್ತು ಪ್ರಕಟಣೆಗಳು. ಪಂಚಾಯಿತಿ ಪ್ರಕಟಿಸಿದ ನಂತರ ದಾಖಲೆಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ; ಆಡಳಿತಾಧಿಕಾರಿ ಅನುಮೋದಿಸಿದ ಹಣಕಾಸು ದಾಖಲೆಗಳನ್ನು ಮಾತ್ರ ಅಂಕಿ-ಅಂಶಗಳಲ್ಲಿ ಎಣಿಸಲಾಗುತ್ತದೆ.',
          en: 'Development projects, Panchayat finances, Gram Sabha meetings and announcements. Records appear here once the Panchayat publishes them; financial figures count only entries approved by the administrator.',
        },
        breadcrumbLabel: { kn: 'ಅಭಿವೃದ್ಧಿ', en: 'Development' },
      },
    },
  ],
}

/**
 * About page (approved About design). Copy uses ONLY facts from the requirements document
 * (§1.2): location, temples named by the owner, facility counts. History, culture and
 * development claims are left for the owner and residents to add.
 */
export const aboutPage = {
  slug: 'about',
  title: { kn: 'ನಮ್ಮ ಬಗ್ಗೆ', en: 'About Nirna' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: true },
      localized: {
        title: { kn: 'ನಿರ್ಣಾವನ್ನು ಅನ್ವೇಷಿಸಿ', en: 'Discover Nirna' },
        subtitle: {
          kn: 'ಪರಂಪರೆ, ಸಂಸ್ಕೃತಿ ಮತ್ತು ಬೆಳೆಯುತ್ತಿರುವ ಸಮುದಾಯದ ಗ್ರಾಮ',
          en: 'A village of heritage, culture and a growing community',
        },
        breadcrumbLabel: { kn: 'ನಮ್ಮ ಬಗ್ಗೆ', en: 'About Nirna' },
      },
    },
    {
      blockType: 'villageIntro' as const,
      localized: {
        heading: { kn: 'ನಮ್ಮ ಗ್ರಾಮ', en: 'Our Village' },
        glanceHeading: { kn: 'ಗ್ರಾಮದ ಒಂದು ನೋಟ', en: 'Village at a Glance' },
        populationLabel: { kn: 'ಒಟ್ಟು ಜನಸಂಖ್ಯೆ', en: 'Total Population' },
        maleLabel: { kn: 'ಪುರುಷರು', en: 'Male' },
        femaleLabel: { kn: 'ಮಹಿಳೆಯರು', en: 'Female' },
        householdsLabel: { kn: 'ಕುಟುಂಬಗಳು', en: 'Households' },
      },
    },
    {
      blockType: 'mediaText' as const,
      shared: { imagePosition: 'left', leafDecoration: true },
      localized: {
        heading: { kn: 'ಇತಿಹಾಸ ಮತ್ತು ಪರಂಪರೆ', en: 'History & Heritage' },
        text: {
          kn: 'ನಿರ್ಣಾದಲ್ಲಿ ಬಸವೇಶ್ವರ, ಹನುಮಾನ್, ಭುವನೇಶ್ವರಿ ದೇವಿ ಮತ್ತು ಹೇಮರೆಡ್ಡಿ ಮಲ್ಲಮ್ಮ ದೇವಸ್ಥಾನಗಳು ಸೇರಿದಂತೆ ಹಲವು ದೇವಾಲಯಗಳಿವೆ.',
          en: 'Nirna is home to several temples, including the Basaweshwara, Hanuman, Bhuvaneshwari Devi and Hemareddy Mallamma temples.',
        },
      },
      cta: customLink('/places', { kn: 'ನಮ್ಮ ಪರಂಪರೆಯನ್ನು ಅನ್ವೇಷಿಸಿ', en: 'Explore Our Heritage' }),
    },
    {
      blockType: 'mediaText' as const,
      shared: { imagePosition: 'right', leafDecoration: false },
      localized: {
        heading: { kn: 'ಸಂಸ್ಕೃತಿ ಮತ್ತು ಸಮುದಾಯ', en: 'Culture & Community' },
        text: {
          kn: 'ನಿರ್ಣಾದ ಹಬ್ಬಗಳು, ಸಂಪ್ರದಾಯಗಳು ಮತ್ತು ಸಮುದಾಯ ಜೀವನವನ್ನು ಗ್ರಾಮಸ್ಥರ ಸಹಯೋಗದೊಂದಿಗೆ ಇಲ್ಲಿ ದಾಖಲಿಸಲಾಗುವುದು.',
          en: 'The festivals, traditions and community life of Nirna will be documented here together with residents.',
        },
      },
      cta: customLink('/news', { kn: 'ಗ್ರಾಮದ ಸುದ್ದಿ', en: 'Village News' }),
    },
    {
      blockType: 'mediaText' as const,
      shared: { imagePosition: 'left', leafDecoration: true },
      localized: {
        heading: { kn: 'ಶಿಕ್ಷಣ ಮತ್ತು ಅಭಿವೃದ್ಧಿ', en: 'Education & Development' },
        text: {
          kn: 'ನಿರ್ಣಾದಲ್ಲಿ ಸರ್ಕಾರಿ ಮತ್ತು ಖಾಸಗಿ ಶಾಲೆಗಳು, ಒಂದು ಕಾಲೇಜು, ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಮತ್ತು ಖಾಸಗಿ ಚಿಕಿತ್ಸಾಲಯಗಳಿವೆ. ಪರಿಶೀಲಿಸಿದ ಅಭಿವೃದ್ಧಿ ಯೋಜನೆಗಳನ್ನು ಅಭಿವೃದ್ಧಿ ಪುಟದಲ್ಲಿ ಪ್ರಕಟಿಸಲಾಗುವುದು.',
          en: 'Nirna has government and private schools, a college, a government hospital and private clinics. Verified development projects will be published on the Development page.',
        },
      },
      cta: customLink('/services', { kn: 'ಇನ್ನಷ್ಟು ತಿಳಿಯಿರಿ', en: 'Learn More' }),
    },
    {
      blockType: 'locationCard' as const,
      localized: {
        heading: { kn: 'ನಮ್ಮ ಸ್ಥಳ', en: 'Our Location' },
        text: {
          kn: 'ನಿರ್ಣಾ ಕರ್ನಾಟಕದ ಬೀದರ್ ಜಿಲ್ಲೆಯಲ್ಲಿದೆ.',
          en: 'Nirna is located in Bidar district, Karnataka.',
        },
      },
      cta: customLink('/map', { kn: 'ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ', en: 'View on Map' }),
    },
  ],
}

/** Village Map page (approved map design). Labels only — markers come from Map Locations. */
export const mapPage = {
  slug: 'map',
  title: { kn: 'ಗ್ರಾಮ ನಕ್ಷೆ', en: 'Village Map' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: false },
      localized: {
        title: { kn: 'ನಿರ್ಣಾ ಗ್ರಾಮ ನಕ್ಷೆ', en: 'Nirna Village Map' },
        subtitle: {
          kn: 'ನಮ್ಮ ಗ್ರಾಮದ ದೇವಾಲಯಗಳು, ಶಾಲೆಗಳು, ಆರೋಗ್ಯ ಸೇವೆಗಳು ಮತ್ತು ಇನ್ನಷ್ಟನ್ನು ಅನ್ವೇಷಿಸಿ',
          en: 'Explore temples, schools, healthcare and more in our village',
        },
        breadcrumbLabel: { kn: 'ಗ್ರಾಮ ನಕ್ಷೆ', en: 'Village Map' },
      },
    },
    {
      blockType: 'villageMap' as const,
      localized: {
        allLabel: { kn: 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು', en: 'All Locations' },
        templesLabel: { kn: 'ದೇವಾಲಯಗಳು', en: 'Temples' },
        educationLabel: { kn: 'ಶಿಕ್ಷಣ', en: 'Education' },
        healthcareLabel: { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' },
        publicLabel: { kn: 'ಸಾರ್ವಜನಿಕ ಸೌಲಭ್ಯಗಳು', en: 'Public Facilities' },
        otherLabel: { kn: 'ಇತರ ಸ್ಥಳಗಳು', en: 'Other Places' },
        searchPlaceholder: { kn: 'ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ…', en: 'Search places…' },
        emptyText: {
          kn: 'ಪರಿಶೀಲಿಸಿದ ಸ್ಥಳಗಳು ಶೀಘ್ರದಲ್ಲೇ ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Verified locations will appear on the map soon.',
        },
        noResultsText: {
          kn: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ಸ್ಥಳಗಳಿಲ್ಲ.',
          en: 'No places match your search.',
        },
        districtNote: {
          kn: 'ಗ್ರಾಮದ ಸ್ಥಳ ಪರಿಶೀಲನೆಯಾಗುವವರೆಗೆ ಬೀದರ್ ಜಿಲ್ಲೆಯನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ.',
          en: 'Showing Bidar district until the village location is verified.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
        villageTitle: { kn: 'ನಿರ್ಣಾ ಗ್ರಾಮ', en: 'Nirna Village' },
        coordinatesPendingText: {
          kn: 'ಪರಿಶೀಲನೆಯ ನಂತರ ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ತೋರಿಸಲಾಗುವುದು',
          en: 'Coordinates will be shown after verification',
        },
        latitudeLabel: { kn: 'ಅಕ್ಷಾಂಶ', en: 'Lat' },
        longitudeLabel: { kn: 'ರೇಖಾಂಶ', en: 'Long' },
        exploreTitle: { kn: 'ನಮ್ಮ ಗ್ರಾಮವನ್ನು ಅನ್ವೇಷಿಸಿ', en: 'Explore Our Village' },
        exploreText: {
          kn: 'ನಿರ್ಣಾವನ್ನು ವಿಶೇಷವಾಗಿಸುವ ಸ್ಥಳಗಳನ್ನು ತಿಳಿಯಿರಿ',
          en: 'Discover the places that make Nirna special',
        },
        fullMapLabel: { kn: 'ಪೂರ್ಣ ನಕ್ಷೆ ನೋಡಿ', en: 'View Full Map' },
        closeFullMapLabel: { kn: 'ಪೂರ್ಣ ನಕ್ಷೆ ಮುಚ್ಚಿ', en: 'Close Full Map' },
      },
    },
  ],
}

/** Header submenu rows, added under the matching top-level item when it has none yet. */
export const navChildren: Record<string, ReturnType<typeof customLink>[]> = {
  '/places': [
    customLink('/places/temples', {
      kn: 'ದೇವಾಲಯಗಳು ಮತ್ತು ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು',
      en: 'Temples & Religious Places',
    }),
    customLink('/education', { kn: 'ಶಿಕ್ಷಣ', en: 'Education' }),
    customLink('/healthcare', { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' }),
    customLink('/facilities', { kn: 'ಇತರ ಸೌಲಭ್ಯಗಳು', en: 'Other Facilities' }),
  ],
}

const categoryLabels = {
  templesLabel: { kn: 'ದೇವಾಲಯಗಳು', en: 'Temples' },
  educationLabel: { kn: 'ಶಿಕ್ಷಣ', en: 'Education' },
  healthcareLabel: { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' },
  publicLabel: { kn: 'ಸಾರ್ವಜನಿಕ ಸೌಲಭ್ಯಗಳು', en: 'Public Facilities' },
  otherLabel: { kn: 'ಇತರ ಸ್ಥಳಗಳು', en: 'Other Places' },
}

const nearMeLabels = {
  nearMeLabel: { kn: 'ನನ್ನ ಹತ್ತಿರ', en: 'Near Me' },
  youAreHereLabel: { kn: 'ನೀವು ಇಲ್ಲಿದ್ದೀರಿ', en: 'You are here' },
  nearMeNote: {
    kn: 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ; ಅದನ್ನು ಉಳಿಸಲಾಗುವುದಿಲ್ಲ.',
    en: 'Your location is used only in your browser and is never saved.',
  },
  nearMeErrorText: {
    kn: 'ನಿಮ್ಮ ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ. ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಸ್ಥಳದ ಅನುಮತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
    en: 'Your location is not available. Please check location permission in your browser.',
  },
}

const viewOnMapLabel = { kn: 'ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ', en: 'View on Village Map' }

/** Shared form wording for the "Suggest …" boxes. */
const suggestFormLabels = {
  kindLabel: { kn: 'ನೀವು ಏನು ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ?', en: 'What are you sending?' },
  kindNewLabel: { kn: 'ಪಟ್ಟಿಯಲ್ಲಿಲ್ಲದ ಸ್ಥಳ', en: 'A missing place' },
  kindCorrectionLabel: { kn: 'ತಿದ್ದುಪಡಿ / ಹೊಸ ಮಾಹಿತಿ', en: 'A correction or update' },
  placeNameLabel: { kn: 'ಸ್ಥಳದ ಹೆಸರು', en: 'Name of the place' },
  locationLabel: { kn: 'ಸ್ಥಳ / ಪ್ರದೇಶ', en: 'Location / area' },
  detailsLabel: { kn: 'ವಿವರಗಳು', en: 'Details' },
  detailsHelp: {
    kn: 'ನಿಮಗೆ ಖಚಿತವಾಗಿ ತಿಳಿದಿರುವುದನ್ನು ಮಾತ್ರ ಬರೆಯಿರಿ. ನಾವು ಪ್ರಕಟಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸುತ್ತೇವೆ.',
    en: 'Please write only what you know for sure. We check everything before publishing.',
  },
  submitterNameLabel: { kn: 'ನಿಮ್ಮ ಹೆಸರು', en: 'Your name' },
  contactLabel: { kn: 'ದೂರವಾಣಿ ಅಥವಾ ಇಮೇಲ್', en: 'Phone or email' },
  optionalLabel: { kn: '(ಐಚ್ಛಿಕ)', en: '(optional)' },
  submitLabel: { kn: 'ಕಳುಹಿಸಿ', en: 'Send Suggestion' },
  sendingLabel: { kn: 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…', en: 'Sending…' },
  privacyNote: {
    kn: 'ನಿಮ್ಮ ಸಲಹೆಯನ್ನು ನಿರ್ಣಾ ನಿರ್ವಾಹಕರು ಮಾತ್ರ ನೋಡುತ್ತಾರೆ. ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಸಂಪರ್ಕ ವಿವರಗಳನ್ನು ಎಂದಿಗೂ ಪ್ರಕಟಿಸಲಾಗುವುದಿಲ್ಲ; ಅಗತ್ಯವಿದ್ದರೆ ಮಾಹಿತಿ ಪರಿಶೀಲನೆಗಾಗಿ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.',
    en: 'Only the NIRNA administrator sees your suggestion. Your name and contact details are never published; they are used only to check the information with you if needed.',
  },
  successText: {
    kn: 'ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ಸಲಹೆಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಪರಿಶೀಲನೆಯ ನಂತರವೇ ವೆಬ್‌ಸೈಟ್ ನವೀಕರಿಸಲಾಗುತ್ತದೆ.',
    en: 'Thank you! Your suggestion has been received. The website is updated only after it has been checked.',
  },
  invalidText: {
    kn: 'ದಯವಿಟ್ಟು ಸ್ಥಳದ ಹೆಸರು ಮತ್ತು ವಿವರಗಳನ್ನು ತುಂಬಿ.',
    en: 'Please fill in the name of the place and the details.',
  },
  rateLimitText: {
    kn: 'ನೀವು ಈಗಾಗಲೇ ಹಲವು ಸಲಹೆಗಳನ್ನು ಕಳುಹಿಸಿದ್ದೀರಿ. ದಯವಿಟ್ಟು ಒಂದು ಗಂಟೆಯ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    en: 'You have already sent several suggestions. Please try again in an hour.',
  },
  errorText: {
    kn: 'ಕ್ಷಮಿಸಿ, ಸಲಹೆಯನ್ನು ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    en: 'Sorry, your suggestion could not be sent. Please try again later.',
  },
}

const suggestBox = (
  section: string,
  heading: { kn: string; en: string },
  text: { kn: string; en: string },
  openLabel: { kn: string; en: string },
) => ({
  blockType: 'suggestBox' as const,
  shared: { section },
  localized: { heading, text, openLabel, closeLabel: { kn: 'ಮುಚ್ಚಿ', en: 'Close' } },
  groups: { form: suggestFormLabels },
})

/** Shared detail-page labels for Facilities sections (education, healthcare, facilities). */
const facilityDetailLabels = {
  viewOnMapLabel,
  galleryHeading: { kn: 'ಫೋಟೋ ಗ್ಯಾಲರಿ', en: 'Photo Gallery' },
  locationHeading: { kn: 'ಸ್ಥಳ', en: 'Location' },
  addressLabel: { kn: 'ವಿಳಾಸ', en: 'Address' },
  contactHeading: { kn: 'ಸಂಪರ್ಕ', en: 'Contact' },
  phoneLabel: { kn: 'ದೂರವಾಣಿ', en: 'Phone' },
  emailLabel: { kn: 'ಇಮೇಲ್', en: 'Email' },
  openingHoursLabel: { kn: 'ಸಮಯ', en: 'Hours' },
  directionsLabel: { kn: 'ದಾರಿ ತೋರಿಸಿ', en: 'Get Directions' },
  lastReviewedLabel: { kn: 'ಕೊನೆಯ ಪರಿಶೀಲನೆ', en: 'Last reviewed' },
  unverifiedNote: {
    kn: 'ಈ ವಿವರಗಳನ್ನು ನಿರ್ಣಾ ತಂಡ ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ.',
    en: 'These details have not yet been verified by the NIRNA team.',
  },
}

/**
 * Places overview. Neutral copy only: no counts, names or facts about specific places —
 * featured cards and map markers come from verified CMS entries.
 */
export const placesPage = {
  slug: 'places',
  title: { kn: 'ಸ್ಥಳಗಳು', en: 'Places' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: true },
      localized: {
        title: { kn: 'ನಿರ್ಣಾದ ಸ್ಥಳಗಳನ್ನು ಅನ್ವೇಷಿಸಿ', en: 'Discover the Places of NIRNA' },
        subtitle: {
          kn: 'ನಮ್ಮ ಗ್ರಾಮದ ಆಧ್ಯಾತ್ಮಿಕ ಪರಂಪರೆ ಮತ್ತು ಪ್ರಮುಖ ಸ್ಥಳಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.',
          en: 'Explore the spiritual heritage and important places of our village.',
        },
        breadcrumbLabel: { kn: 'ಸ್ಥಳಗಳು', en: 'Places' },
      },
    },
    {
      blockType: 'categoryIntro' as const,
      localized: {
        heading: { kn: 'ನಿರ್ಣಾದಲ್ಲಿನ ಸ್ಥಳಗಳು', en: 'Places in Nirna' },
        text: {
          kn: 'ದೇವಾಲಯಗಳು, ಶಾಲೆಗಳು, ಆರೋಗ್ಯ ಸೇವೆಗಳು ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸೌಲಭ್ಯಗಳು ನಮ್ಮ ಗ್ರಾಮದ ದೈನಂದಿನ ಜೀವನದ ಭಾಗವಾಗಿವೆ. ಕೆಳಗಿನ ವಿಭಾಗಗಳ ಮೂಲಕ ಅವುಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.',
          en: 'Temples, schools, health services and public facilities are part of everyday life in our village. Explore them by category below.',
        },
      },
    },
    {
      blockType: 'categoryCards' as const,
      localized: {
        heading: { kn: 'ವಿಭಾಗದ ಪ್ರಕಾರ ಅನ್ವೇಷಿಸಿ', en: 'Explore by Category' },
      },
      rows: {
        cards: [
          {
            shared: { icon: 'temples' },
            localized: {
              title: { kn: 'ದೇವಾಲಯಗಳು', en: 'Temples' },
              description: {
                kn: 'ನಿರ್ಣಾದ ದೇವಾಲಯಗಳು ಮತ್ತು ಆಧ್ಯಾತ್ಮಿಕ ಪರಂಪರೆಯನ್ನು ತಿಳಿಯಿರಿ.',
                en: 'Discover the temples and spiritual heritage of Nirna.',
              },
            },
            cta: customLink('/places/temples', { kn: 'ಅನ್ವೇಷಿಸಿ', en: 'Explore' }),
          },
          {
            shared: { icon: 'education' },
            localized: {
              title: { kn: 'ಶಿಕ್ಷಣ', en: 'Education' },
              description: {
                kn: 'ಗ್ರಾಮದ ಶಾಲೆಗಳು ಮತ್ತು ಕಲಿಕೆಯ ಸ್ಥಳಗಳು.',
                en: 'Schools and places of learning in the village.',
              },
            },
            cta: customLink('/education', { kn: 'ಅನ್ವೇಷಿಸಿ', en: 'Explore' }),
          },
          {
            shared: { icon: 'healthcare' },
            localized: {
              title: { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' },
              description: {
                kn: 'ಆಸ್ಪತ್ರೆಗಳು, ಚಿಕಿತ್ಸಾಲಯಗಳು ಮತ್ತು ಆರೋಗ್ಯ ಸೇವೆಗಳು.',
                en: 'Hospitals, clinics and health services.',
              },
            },
            cta: customLink('/healthcare', { kn: 'ಅನ್ವೇಷಿಸಿ', en: 'Explore' }),
          },
          {
            shared: { icon: 'facilities' },
            localized: {
              title: { kn: 'ಇತರ ಸೌಲಭ್ಯಗಳು', en: 'Other Facilities' },
              description: {
                kn: 'ಬ್ಯಾಂಕ್‌ಗಳು, ಕಚೇರಿಗಳು, ಸಾರಿಗೆ ಮತ್ತು ಇತರ ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳು.',
                en: 'Banks, offices, transport and other public services.',
              },
            },
            cta: customLink('/facilities', { kn: 'ಅನ್ವೇಷಿಸಿ', en: 'Explore' }),
          },
        ],
      },
    },
    {
      blockType: 'featuredPlaces' as const,
      shared: { limit: 4 },
      localized: {
        heading: { kn: 'ಪ್ರಮುಖ ಸ್ಥಳಗಳು', en: 'Featured Places' },
        subheading: {
          kn: 'ನಮ್ಮ ಗ್ರಾಮದ ಕೆಲವು ಪ್ರಮುಖ ಸ್ಥಳಗಳು',
          en: 'Some of the important places in our village',
        },
        emptyText: {
          kn: 'ಪರಿಶೀಲನೆಯ ನಂತರ ಪ್ರಮುಖ ಸ್ಥಳಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Featured places will appear here once they are verified.',
        },
        ...categoryLabels,
      },
    },
    {
      // Landmarks, historical and public places. Hidden until one is published; its labels are
      // also the headings of their detail pages (/places/<slug>).
      blockType: 'placeDirectory' as const,
      shared: { source: 'places', categories: ['historical', 'landmark', 'public'] },
      localized: {
        heading: { kn: 'ಹೆಗ್ಗುರುತುಗಳು ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸ್ಥಳಗಳು', en: 'Landmarks and Public Places' },
        allLabel: { kn: 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು', en: 'All Places' },
        searchPlaceholder: { kn: 'ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ…', en: 'Search places…' },
        noResultsText: {
          kn: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ಸ್ಥಳಗಳಿಲ್ಲ.',
          en: 'No places match your search.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
      },
      groups: {
        detail: {
          ...facilityDetailLabels,
          aboutHeading: { kn: 'ಸ್ಥಳದ ಬಗ್ಗೆ', en: 'About this Place' },
          historyHeading: { kn: 'ಇತಿಹಾಸ', en: 'History' },
          significanceHeading: { kn: 'ಮಹತ್ವ', en: 'Significance' },
          festivalsHeading: { kn: 'ಉತ್ಸವಗಳು', en: 'Festivals' },
          relatedHeading: { kn: 'ಇತರ ದೇವಾಲಯಗಳು', en: 'Other Temples' },
          backLabel: { kn: 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು', en: 'All Places' },
        },
      },
    },
    {
      blockType: 'categoryMap' as const,
      shared: { listLimit: 5 },
      localized: {
        ...nearMeLabels,
        heading: { kn: 'ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ', en: 'Find Places on the Map' },
        emptyText: {
          kn: 'ಪರಿಶೀಲಿಸಿದ ಸ್ಥಳಗಳು ಶೀಘ್ರದಲ್ಲೇ ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Verified locations will appear on the map soon.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
        // Same as the other section maps: without it the list had no "Get Directions" icons.
        directionsLabel: { kn: 'ದಾರಿ ತೋರಿಸಿ', en: 'Get Directions' },
        ...categoryLabels,
      },
      cta: customLink('/map', { kn: 'ಗ್ರಾಮ ನಕ್ಷೆ ತೆರೆಯಿರಿ', en: 'Open Village Map' }),
    },
  ],
}

/**
 * Temples section (/places/temples). The temple count from planning ("8+") is NOT seeded — it
 * must be verified first; editors can add it to the stats panel. No histories or festivals.
 */
export const templesPage = {
  slug: 'temples',
  title: { kn: 'ದೇವಾಲಯಗಳು', en: 'Temples' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: true },
      localized: {
        title: { kn: 'ದೇವಾಲಯಗಳು ಮತ್ತು ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು', en: 'Temples and Religious Places' },
        subtitle: {
          kn: 'ದೇವಾಲಯಗಳು, ಚರ್ಚ್‌ಗಳು ಮತ್ತು ಮಸೀದಿಗಳು: ನಮ್ಮ ಗ್ರಾಮದ ಪೂಜಾ ಸ್ಥಳಗಳು ಮತ್ತು ಅವುಗಳ ಸಂಪ್ರದಾಯಗಳು.',
          en: "Temples, churches and masjids: our village's places of worship and their traditions.",
        },
        breadcrumbLabel: { kn: 'ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು', en: 'Religious Places' },
      },
      links: { breadcrumbParent: customLink('/places', { kn: 'ಸ್ಥಳಗಳು', en: 'Places' }) },
    },
    {
      blockType: 'categoryIntro' as const,
      localized: {
        heading: { kn: 'ನಮ್ಮ ಪೂಜಾ ಸ್ಥಳಗಳು', en: 'Our Places of Worship' },
        text: {
          kn: 'ದೇವಾಲಯಗಳು, ಚರ್ಚ್‌ಗಳು ಮತ್ತು ಮಸೀದಿಗಳು ನಿರ್ಣಾದ ಜೀವನದ ಕೇಂದ್ರವಾಗಿವೆ. ಪೂಜೆ, ಹಬ್ಬಗಳು ಮತ್ತು ಆಚರಣೆಗಳಿಗಾಗಿ ಅವು ಜನರನ್ನು ಒಂದುಗೂಡಿಸುತ್ತವೆ.',
          en: 'Temples, churches and masjids are at the heart of life in Nirna, bringing people together for worship, festivals and celebrations.',
        },
      },
      rows: {
        stats: [
          {
            shared: { icon: 'heritage' },
            localized: { label: { kn: 'ಆಧ್ಯಾತ್ಮಿಕ ಪರಂಪರೆ', en: 'Spiritual Heritage' } },
          },
          {
            shared: { icon: 'community' },
            localized: { label: { kn: 'ಸಮುದಾಯದ ಉತ್ಸವಗಳು', en: 'Community Festivals' } },
          },
          {
            shared: { icon: 'location' },
            localized: { label: { kn: 'ನಿರ್ಣಾದಾದ್ಯಂತ ಸ್ಥಳಗಳು', en: 'Locations across Nirna' } },
          },
        ],
      },
    },
    {
      blockType: 'placeDirectory' as const,
      shared: { source: 'places', categories: ['temple', 'church', 'masjid'] },
      localized: {
        heading: { kn: 'ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳನ್ನು ಅನ್ವೇಷಿಸಿ', en: 'Explore Religious Places' },
        allLabel: { kn: 'ಎಲ್ಲಾ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು', en: 'All Religious Places' },
        majorLabel: { kn: 'ಪ್ರಮುಖ ಸ್ಥಳಗಳು', en: 'Major Places' },
        otherLabel: { kn: 'ಇತರ ಸ್ಥಳಗಳು', en: 'Other Places' },
        locationLabel: { kn: 'ಸ್ಥಳದ ಪ್ರಕಾರ', en: 'By Location' },
        searchPlaceholder: {
          kn: 'ದೇವಾಲಯ, ಚರ್ಚ್, ಮಸೀದಿ ಹುಡುಕಿ…',
          en: 'Search temples, churches, masjids…',
        },
        emptyText: {
          kn: 'ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳನ್ನು ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು.',
          en: 'Religious places will be listed here once they are added.',
        },
        noResultsText: {
          kn: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳಿಲ್ಲ.',
          en: 'No religious places match your search.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
      },
      groups: {
        detail: {
          aboutHeading: { kn: 'ದೇವಾಲಯದ ಬಗ್ಗೆ', en: 'About the Temple' },
          historyHeading: { kn: 'ಇತಿಹಾಸ', en: 'History' },
          significanceHeading: { kn: 'ಮಹತ್ವ', en: 'Significance' },
          festivalsHeading: { kn: 'ಉತ್ಸವಗಳು', en: 'Festivals' },
          galleryHeading: { kn: 'ಫೋಟೋ ಗ್ಯಾಲರಿ', en: 'Photo Gallery' },
          relatedHeading: { kn: 'ಇತರ ದೇವಾಲಯಗಳು', en: 'Other Temples' },
          locationHeading: { kn: 'ಸ್ಥಳ', en: 'Location' },
          addressLabel: { kn: 'ವಿಳಾಸ', en: 'Address' },
          contactHeading: { kn: 'ಸಂಪರ್ಕ', en: 'Contact' },
          phoneLabel: { kn: 'ದೂರವಾಣಿ', en: 'Phone' },
          emailLabel: { kn: 'ಇಮೇಲ್', en: 'Email' },
          directionsLabel: { kn: 'ದಾರಿ ತೋರಿಸಿ', en: 'Get Directions' },
          lastReviewedLabel: { kn: 'ಕೊನೆಯ ಪರಿಶೀಲನೆ', en: 'Last reviewed' },
          unverifiedNote: {
            kn: 'ಈ ವಿವರಗಳನ್ನು ನಿರ್ಣಾ ತಂಡ ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ.',
            en: 'These details have not yet been verified by the NIRNA team.',
          },
          backLabel: { kn: 'ಎಲ್ಲಾ ದೇವಾಲಯಗಳು', en: 'All Temples' },
          viewOnMapLabel,
        },
      },
    },
    {
      blockType: 'categoryMap' as const,
      shared: { groups: ['temples'], listLimit: 6 },
      localized: {
        ...nearMeLabels,
        heading: {
          kn: 'ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳು',
          en: 'Religious Places on the Village Map',
        },
        emptyText: {
          kn: 'ಪರಿಶೀಲನೆಯ ನಂತರ ಧಾರ್ಮಿಕ ಸ್ಥಳಗಳ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Locations of religious places will appear on the map once verified.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
        directionsLabel: { kn: 'ದಾರಿ ತೋರಿಸಿ', en: 'Get Directions' },
        templesLabel: { kn: 'ದೇವಾಲಯಗಳು', en: 'Temples' },
      },
      cta: customLink('/map', { kn: 'ಪೂರ್ಣ ನಕ್ಷೆ ನೋಡಿ', en: 'View Full Map' }),
    },
    suggestBox(
      'temples',
      { kn: 'ಧಾರ್ಮಿಕ ಸ್ಥಳವನ್ನು ಸೂಚಿಸಿ', en: 'Suggest a Religious Place' },
      {
        kn: 'ಪಟ್ಟಿಯಲ್ಲಿ ಯಾವುದಾದರೂ ದೇವಾಲಯ, ಚರ್ಚ್ ಅಥವಾ ಮಸೀದಿ ಇಲ್ಲವೇ ಅಥವಾ ಮಾಹಿತಿ ತಪ್ಪಾಗಿದೆಯೇ? ನಮಗೆ ತಿಳಿಸಿ.',
        en: 'Is a temple, church or masjid missing, or is some information wrong? Let us know.',
      },
      { kn: 'ಧಾರ್ಮಿಕ ಸ್ಥಳವನ್ನು ಸೂಚಿಸಿ', en: 'Suggest a Religious Place' },
    ),
  ],
}

/**
 * Education section (/education). The counts come from Village Profile (owner-provided,
 * approximate — the same figures as the homepage). No school names, phones or photos.
 */
export const educationPage = {
  slug: 'education',
  title: { kn: 'ಶಿಕ್ಷಣ', en: 'Education' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: true },
      localized: {
        title: { kn: 'ನಿರ್ಣಾದಲ್ಲಿ ಶಿಕ್ಷಣ', en: 'Education in Nirna' },
        subtitle: {
          kn: 'ಉಜ್ವಲ ಭವಿಷ್ಯಕ್ಕಾಗಿ ಯುವ ಮನಸ್ಸುಗಳನ್ನು ಪೋಷಿಸುವುದು.',
          en: 'Nurturing young minds for a brighter future.',
        },
        breadcrumbLabel: { kn: 'ಶಿಕ್ಷಣ', en: 'Education' },
      },
      links: { breadcrumbParent: customLink('/places', { kn: 'ಸ್ಥಳಗಳು', en: 'Places' }) },
    },
    {
      blockType: 'categoryIntro' as const,
      localized: {
        heading: { kn: 'ನಮ್ಮ ಶಿಕ್ಷಣ ಕ್ಷೇತ್ರ', en: 'Our Education Landscape' },
        text: {
          kn: 'ನಿರ್ಣಾದಲ್ಲಿರುವ ಸರ್ಕಾರಿ ಮತ್ತು ಖಾಸಗಿ ಶಾಲೆಗಳು ಹಾಗೂ ಕಾಲೇಜು ಗ್ರಾಮದ ಮಕ್ಕಳು ಮತ್ತು ಯುವಜನರಿಗೆ ಶಿಕ್ಷಣ ನೀಡುತ್ತವೆ.',
          en: 'Government and private schools and a college in Nirna serve the children and young people of the village.',
        },
      },
      rows: {
        stats: [
          {
            shared: { icon: 'education', figure: 'governmentSchools' },
            localized: { label: { kn: 'ಸರ್ಕಾರಿ ಶಾಲೆಗಳು', en: 'Government Schools' } },
          },
          {
            shared: { icon: 'education', figure: 'privateSchools' },
            localized: { label: { kn: 'ಖಾಸಗಿ ಶಾಲೆಗಳು', en: 'Private Schools' } },
          },
          {
            shared: { icon: 'facilities', figure: 'colleges', figureStyle: 'exact' },
            localized: { label: { kn: 'ಕಾಲೇಜು', en: 'College' } },
          },
        ],
      },
    },
    {
      blockType: 'placeDirectory' as const,
      shared: {
        source: 'facilities',
        categories: ['government-school', 'private-school', 'college'],
      },
      localized: {
        heading: { kn: 'ಶಾಲೆಗಳು ಮತ್ತು ಕಾಲೇಜು', en: 'Schools and College' },
        allLabel: { kn: 'ಎಲ್ಲಾ ಸಂಸ್ಥೆಗಳು', en: 'All Institutions' },
        locationLabel: { kn: 'ಸ್ಥಳದ ಪ್ರಕಾರ', en: 'By Location' },
        searchPlaceholder: { kn: 'ಸಂಸ್ಥೆಗಳನ್ನು ಹುಡುಕಿ…', en: 'Search institutions…' },
        emptyText: {
          kn: 'ಶಾಲೆಗಳು ಮತ್ತು ಕಾಲೇಜಿನ ಪೂರ್ಣ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು. ಈಗಾಗಲೇ ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿರುವ ಶಾಲೆಗಳು ಕೆಳಗಿನ ನಕ್ಷೆಯಲ್ಲಿ ಮತ್ತು ಸ್ಥಳಗಳು ವಿಭಾಗದಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Full profiles of schools and the college will be listed here once their details are verified and added. The schools already on the village map are shown in the map below and under Places.',
        },
        noResultsText: {
          kn: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ಸಂಸ್ಥೆಗಳಿಲ್ಲ.',
          en: 'No institutions match your search.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
      },
      rows: {
        categoryFilters: [
          {
            shared: { categories: ['government-school'] },
            localized: { label: { kn: 'ಸರ್ಕಾರಿ ಶಾಲೆಗಳು', en: 'Government Schools' } },
          },
          {
            shared: { categories: ['private-school'] },
            localized: { label: { kn: 'ಖಾಸಗಿ ಶಾಲೆಗಳು', en: 'Private Schools' } },
          },
          {
            shared: { categories: ['college'] },
            localized: { label: { kn: 'ಕಾಲೇಜು', en: 'College' } },
          },
        ],
      },
      groups: {
        detail: {
          ...facilityDetailLabels,
          aboutHeading: { kn: 'ಸಂಸ್ಥೆಯ ಬಗ್ಗೆ', en: 'About the Institution' },
          programmesHeading: { kn: 'ತರಗತಿಗಳು ಮತ್ತು ಕೋರ್ಸ್‌ಗಳು', en: 'Levels and Programmes' },
          servicesHeading: { kn: 'ಸೌಲಭ್ಯಗಳು', en: 'Facilities' },
          relatedHeading: { kn: 'ಇತರ ಸಂಸ್ಥೆಗಳು', en: 'Other Institutions' },
          backLabel: { kn: 'ಎಲ್ಲಾ ಸಂಸ್ಥೆಗಳು', en: 'All Institutions' },
        },
      },
    },
    {
      blockType: 'categoryMap' as const,
      shared: { groups: ['education'], listLimit: 6 },
      localized: {
        ...nearMeLabels,
        heading: { kn: 'ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿ ಶಿಕ್ಷಣ ಸಂಸ್ಥೆಗಳು', en: 'Education on the Village Map' },
        emptyText: {
          kn: 'ಪರಿಶೀಲನೆಯ ನಂತರ ಶಾಲೆಗಳ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'School locations will appear on the map once verified.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
        directionsLabel: { kn: 'ದಾರಿ ತೋರಿಸಿ', en: 'Get Directions' },
        educationLabel: { kn: 'ಶಿಕ್ಷಣ', en: 'Education' },
      },
      cta: customLink('/map', { kn: 'ಪೂರ್ಣ ನಕ್ಷೆ ನೋಡಿ', en: 'View Full Map' }),
    },
    suggestBox(
      'education',
      { kn: 'ಸಂಸ್ಥೆಯನ್ನು ಸೂಚಿಸಿ', en: 'Suggest an Institution' },
      {
        kn: 'ಯಾವುದಾದರೂ ಶಾಲೆ ಅಥವಾ ಕಾಲೇಜು ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲವೇ ಅಥವಾ ಮಾಹಿತಿ ತಪ್ಪಾಗಿದೆಯೇ? ನಮಗೆ ತಿಳಿಸಿ.',
        en: 'Is a school or college missing, or is some information wrong? Let us know.',
      },
      { kn: 'ಸಂಸ್ಥೆಯನ್ನು ಸೂಚಿಸಿ', en: 'Suggest an Institution' },
    ),
  ],
}

/**
 * Healthcare section (/healthcare). Counts from Village Profile (owner-provided, approximate).
 * No hospital names, services, timings or phone numbers.
 */
export const healthcarePage = {
  slug: 'healthcare',
  title: { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: true },
      localized: {
        title: { kn: 'ನಿರ್ಣಾದಲ್ಲಿ ಆರೋಗ್ಯ ಸೇವೆಗಳು', en: 'Healthcare in Nirna' },
        subtitle: {
          kn: 'ಆರೋಗ್ಯಕರ ಮತ್ತು ಬಲಿಷ್ಠ ಸಮುದಾಯಕ್ಕಾಗಿ ಅಗತ್ಯ ಆರೋಗ್ಯ ಸೇವೆಗಳ ಲಭ್ಯತೆ.',
          en: 'Access to essential healthcare services for a healthier and stronger community.',
        },
        breadcrumbLabel: { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' },
      },
      links: { breadcrumbParent: customLink('/places', { kn: 'ಸ್ಥಳಗಳು', en: 'Places' }) },
    },
    {
      blockType: 'categoryIntro' as const,
      localized: {
        heading: { kn: 'ನಮ್ಮ ಆರೋಗ್ಯ ಸೇವೆಗಳು', en: 'Our Healthcare Services' },
        text: {
          kn: 'ನಿರ್ಣಾದಲ್ಲಿರುವ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಮತ್ತು ಖಾಸಗಿ ಆಸ್ಪತ್ರೆಗಳು ಹಾಗೂ ಚಿಕಿತ್ಸಾಲಯಗಳು ಗ್ರಾಮದ ಜನರಿಗೆ ಆರೋಗ್ಯ ಸೇವೆ ಒದಗಿಸುತ್ತವೆ.',
          en: 'A government hospital and private hospitals and clinics in Nirna provide healthcare for the people of the village.',
        },
      },
      rows: {
        stats: [
          {
            shared: { icon: 'healthcare', figure: 'governmentHospitals', figureStyle: 'exact' },
            localized: { label: { kn: 'ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ', en: 'Government Hospital' } },
          },
          {
            shared: {
              icon: 'healthcare',
              figure: 'privateHospitalsAndClinics',
              figureStyle: 'moreThan',
            },
            localized: {
              label: { kn: 'ಖಾಸಗಿ ಆಸ್ಪತ್ರೆಗಳು / ಚಿಕಿತ್ಸಾಲಯಗಳು', en: 'Private Hospitals / Clinics' },
            },
          },
        ],
      },
    },
    {
      blockType: 'placeDirectory' as const,
      shared: {
        source: 'facilities',
        categories: ['government-hospital', 'private-hospital', 'clinic'],
        showServices: true,
      },
      localized: {
        heading: { kn: 'ಆಸ್ಪತ್ರೆಗಳು ಮತ್ತು ಚಿಕಿತ್ಸಾಲಯಗಳು', en: 'Hospitals and Clinics' },
        allLabel: { kn: 'ಎಲ್ಲಾ ಸೌಲಭ್ಯಗಳು', en: 'All Facilities' },
        locationLabel: { kn: 'ಸ್ಥಳದ ಪ್ರಕಾರ', en: 'By Location' },
        searchPlaceholder: {
          kn: 'ಆಸ್ಪತ್ರೆ ಅಥವಾ ಸೇವೆ ಹುಡುಕಿ…',
          en: 'Search hospitals or services…',
        },
        emptyText: {
          kn: 'ಆಸ್ಪತ್ರೆಗಳು ಮತ್ತು ಚಿಕಿತ್ಸಾಲಯಗಳ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು.',
          en: 'Hospitals and clinics will be listed here once their details are verified and added.',
        },
        noResultsText: {
          kn: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ಸೌಲಭ್ಯಗಳಿಲ್ಲ.',
          en: 'No facilities match your search.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
      },
      rows: {
        categoryFilters: [
          {
            shared: { categories: ['government-hospital'] },
            localized: { label: { kn: 'ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ', en: 'Government Hospital' } },
          },
          {
            shared: { categories: ['private-hospital', 'clinic'] },
            localized: {
              label: { kn: 'ಖಾಸಗಿ ಆಸ್ಪತ್ರೆಗಳು / ಚಿಕಿತ್ಸಾಲಯಗಳು', en: 'Private Hospitals / Clinics' },
            },
          },
        ],
      },
      groups: {
        detail: {
          ...facilityDetailLabels,
          aboutHeading: { kn: 'ಸೌಲಭ್ಯದ ಬಗ್ಗೆ', en: 'About the Facility' },
          servicesHeading: { kn: 'ಲಭ್ಯವಿರುವ ಸೇವೆಗಳು', en: 'Available Services' },
          relatedHeading: { kn: 'ಇತರ ಆರೋಗ್ಯ ಸೌಲಭ್ಯಗಳು', en: 'Other Healthcare Facilities' },
          backLabel: { kn: 'ಎಲ್ಲಾ ಆರೋಗ್ಯ ಸೌಲಭ್ಯಗಳು', en: 'All Healthcare Facilities' },
        },
      },
    },
    {
      blockType: 'categoryMap' as const,
      shared: { groups: ['healthcare'], listLimit: 6 },
      localized: {
        ...nearMeLabels,
        heading: { kn: 'ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿ ಆರೋಗ್ಯ ಸೌಲಭ್ಯಗಳು', en: 'Healthcare on the Village Map' },
        emptyText: {
          kn: 'ಪರಿಶೀಲನೆಯ ನಂತರ ಆಸ್ಪತ್ರೆಗಳ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Hospital locations will appear on the map once verified.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
        directionsLabel: { kn: 'ದಾರಿ ತೋರಿಸಿ', en: 'Get Directions' },
        healthcareLabel: { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' },
      },
      cta: customLink('/map', { kn: 'ಪೂರ್ಣ ನಕ್ಷೆ ನೋಡಿ', en: 'View Full Map' }),
    },
    suggestBox(
      'healthcare',
      { kn: 'ಆರೋಗ್ಯ ಸೌಲಭ್ಯವನ್ನು ಸೂಚಿಸಿ', en: 'Suggest a Healthcare Facility' },
      {
        kn: 'ಯಾವುದಾದರೂ ಆಸ್ಪತ್ರೆ ಅಥವಾ ಚಿಕಿತ್ಸಾಲಯ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲವೇ ಅಥವಾ ಮಾಹಿತಿ ತಪ್ಪಾಗಿದೆಯೇ? ನಮಗೆ ತಿಳಿಸಿ.',
        en: 'Is a hospital or clinic missing, or is some information wrong? Let us know.',
      },
      { kn: 'ಸೌಲಭ್ಯವನ್ನು ಸೂಚಿಸಿ', en: 'Suggest a Facility' },
    ),
  ],
}

/**
 * Other Facilities section (/facilities): banking, transport, government offices and other
 * services. No bank branch names, office names, timings or phone numbers.
 */
export const facilitiesPage = {
  slug: 'facilities',
  title: { kn: 'ಇತರ ಸೌಲಭ್ಯಗಳು', en: 'Other Facilities' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: true },
      localized: {
        title: { kn: 'ನಿರ್ಣಾದ ಇತರ ಸೌಲಭ್ಯಗಳು', en: 'Other Facilities in Nirna' },
        subtitle: {
          kn: 'ಬ್ಯಾಂಕಿಂಗ್, ಸಾರಿಗೆ, ಸರ್ಕಾರಿ ಕಚೇರಿಗಳು ಮತ್ತು ಅಗತ್ಯ ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳು.',
          en: 'Banking, transport, government offices and essential public services.',
        },
        breadcrumbLabel: { kn: 'ಇತರ ಸೌಲಭ್ಯಗಳು', en: 'Other Facilities' },
      },
      links: { breadcrumbParent: customLink('/places', { kn: 'ಸ್ಥಳಗಳು', en: 'Places' }) },
    },
    {
      blockType: 'categoryIntro' as const,
      localized: {
        heading: { kn: 'ಅಗತ್ಯ ಸೇವೆಗಳು', en: 'Essential Services' },
        text: {
          kn: 'ಗ್ರಾಮದ ದೈನಂದಿನ ಜೀವನಕ್ಕೆ ನೆರವಾಗುವ ಬ್ಯಾಂಕ್‌ಗಳು, ಸಾರಿಗೆ, ಸರ್ಕಾರಿ ಕಚೇರಿಗಳು ಮತ್ತು ಇತರ ಸಾರ್ವಜನಿಕ ಸೌಲಭ್ಯಗಳನ್ನು ಇಲ್ಲಿ ಹುಡುಕಿ.',
          en: 'Find the banks, transport, government offices and other public facilities that support everyday life in the village.',
        },
      },
      rows: {
        stats: [
          {
            shared: { icon: 'facilities' },
            localized: { label: { kn: 'ಬ್ಯಾಂಕಿಂಗ್', en: 'Banking' } },
          },
          {
            shared: { icon: 'location' },
            localized: { label: { kn: 'ಸಾರಿಗೆ', en: 'Transport' } },
          },
          {
            shared: { icon: 'facilities' },
            localized: { label: { kn: 'ಸರ್ಕಾರಿ ಕಚೇರಿಗಳು', en: 'Government Offices' } },
          },
          {
            shared: { icon: 'community' },
            localized: { label: { kn: 'ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳು', en: 'Public Services' } },
          },
        ],
      },
    },
    {
      blockType: 'placeDirectory' as const,
      shared: {
        source: 'facilities',
        categories: ['bank', 'bus-stop', 'government-office', 'public-facility', 'other-service'],
        showServices: true,
      },
      localized: {
        heading: { kn: 'ಸೌಲಭ್ಯಗಳು ಮತ್ತು ಸೇವೆಗಳು', en: 'Facilities and Services' },
        allLabel: { kn: 'ಎಲ್ಲಾ ಸೌಲಭ್ಯಗಳು', en: 'All Facilities' },
        locationLabel: { kn: 'ಸ್ಥಳದ ಪ್ರಕಾರ', en: 'By Location' },
        searchPlaceholder: { kn: 'ಸೌಲಭ್ಯಗಳನ್ನು ಹುಡುಕಿ…', en: 'Search facilities…' },
        emptyText: {
          kn: 'ಸೌಲಭ್ಯಗಳ ಪೂರ್ಣ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿದ ನಂತರ ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು. ಬಸ್ ನಿಲ್ದಾಣದಂತಹ ಈಗಾಗಲೇ ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿರುವ ಸ್ಥಳಗಳು ಕೆಳಗಿನ ನಕ್ಷೆಯಲ್ಲಿ ಮತ್ತು ಸ್ಥಳಗಳು ವಿಭಾಗದಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Full profiles of facilities will be listed here once their details are verified and added. Places already on the village map, such as the bus stop, are shown in the map below and under Places.',
        },
        noResultsText: {
          kn: 'ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ ಸೌಲಭ್ಯಗಳಿಲ್ಲ.',
          en: 'No facilities match your search.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
      },
      rows: {
        categoryFilters: [
          {
            shared: { categories: ['bank'] },
            localized: { label: { kn: 'ಬ್ಯಾಂಕಿಂಗ್', en: 'Banking' } },
          },
          {
            shared: { categories: ['bus-stop'] },
            localized: { label: { kn: 'ಸಾರಿಗೆ', en: 'Transport' } },
          },
          {
            shared: { categories: ['government-office'] },
            localized: { label: { kn: 'ಸರ್ಕಾರಿ ಕಚೇರಿಗಳು', en: 'Government Offices' } },
          },
          {
            shared: { categories: ['public-facility', 'other-service'] },
            localized: { label: { kn: 'ಇತರ ಸೇವೆಗಳು', en: 'Other Services' } },
          },
        ],
      },
      groups: {
        detail: {
          ...facilityDetailLabels,
          aboutHeading: { kn: 'ಸೌಲಭ್ಯದ ಬಗ್ಗೆ', en: 'About the Facility' },
          servicesHeading: { kn: 'ಲಭ್ಯವಿರುವ ಸೇವೆಗಳು', en: 'Available Services' },
          relatedHeading: { kn: 'ಇತರ ಸೌಲಭ್ಯಗಳು', en: 'Other Facilities' },
          backLabel: { kn: 'ಎಲ್ಲಾ ಸೌಲಭ್ಯಗಳು', en: 'All Facilities' },
        },
      },
    },
    {
      blockType: 'categoryMap' as const,
      shared: { groups: ['public'], listLimit: 6 },
      localized: {
        ...nearMeLabels,
        heading: { kn: 'ಗ್ರಾಮ ನಕ್ಷೆಯಲ್ಲಿ ಸೌಲಭ್ಯಗಳು', en: 'Facilities on the Village Map' },
        emptyText: {
          kn: 'ಪರಿಶೀಲನೆಯ ನಂತರ ಸೌಲಭ್ಯಗಳ ಸ್ಥಳಗಳು ನಕ್ಷೆಯಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
          en: 'Facility locations will appear on the map once verified.',
        },
        viewDetailsLabel: { kn: 'ವಿವರಗಳನ್ನು ನೋಡಿ', en: 'View Details' },
        directionsLabel: { kn: 'ದಾರಿ ತೋರಿಸಿ', en: 'Get Directions' },
        publicLabel: { kn: 'ಸಾರ್ವಜನಿಕ ಸೌಲಭ್ಯಗಳು', en: 'Public Facilities' },
      },
      cta: customLink('/map', { kn: 'ಪೂರ್ಣ ನಕ್ಷೆ ನೋಡಿ', en: 'View Full Map' }),
    },
    suggestBox(
      'facilities',
      { kn: 'ಸೌಲಭ್ಯವನ್ನು ಸೂಚಿಸಿ', en: 'Suggest a Facility' },
      {
        kn: 'ಯಾವುದಾದರೂ ಸೌಲಭ್ಯ ಅಥವಾ ಸೇವೆ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲವೇ ಅಥವಾ ಮಾಹಿತಿ ತಪ್ಪಾಗಿದೆಯೇ? ನಮಗೆ ತಿಳಿಸಿ.',
        en: 'Is a facility or service missing, or is some information wrong? Let us know.',
      },
      { kn: 'ಸೌಲಭ್ಯವನ್ನು ಸೂಚಿಸಿ', en: 'Suggest a Facility' },
    ),
  ],
}

/**
 * Starter external news sources — created DISABLED and set to review everything. The Super Admin
 * switches them on in News Management → News Sources after reading each source's terms.
 * Checked on 2026-11-14: the PIB feed works (Hindi headlines + links only at that time);
 * no working RSS feed was found for the Karnataka Government or Bidar district websites.
 */
export const newsSources = [
  {
    name: 'GNews — Nirna, Bidar and Karnataka',
    provider: 'gnews' as const,
    enabled: false,
    autoPublish: false,
    queries: [
      { query: 'Nirna AND Bidar', coverageLocation: 'nirna' as const },
      { query: 'Bidar', coverageLocation: 'bidar' as const },
      { query: 'Karnataka', coverageLocation: 'karnataka' as const },
    ],
    coverageLocations: ['nirna', 'bidar', 'karnataka'] as ('nirna' | 'bidar' | 'karnataka')[],
    defaultCategory: 'other' as const,
    sourceLanguage: 'en' as const,
    trustLevel: 'standard' as const,
    contentUsage: 'headline-link' as const,
    allowImages: false,
    termsUrl: 'https://gnews.io/legal/terms-of-service',
    notes:
      'Needs GNEWS_API_KEY in the server environment. Free plan: non-commercial use only, 100 requests/day, 12-hour delay. Articles belong to their publishers: only the headline and a link to the original are shown.',
  },
  {
    name: 'Press Information Bureau (PIB)',
    provider: 'rss' as const,
    enabled: false,
    autoPublish: false,
    feedUrl: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3',
    coverageLocations: ['india'] as 'india'[],
    defaultCategory: 'government' as const,
    sourceLanguage: 'hi' as const,
    trustLevel: 'official' as const,
    contentUsage: 'unknown' as const,
    allowImages: false,
    attributionText: 'Source: Press Information Bureau, Government of India',
    termsUrl: 'https://www.pib.gov.in/ViewRss.aspx?lang=1&reg=1',
    notes:
      'Checked 2026-11-14: the feed returned Hindi headlines and links only (no dates or summaries), so items need translation and review. Confirm PIB reuse terms before setting "Content use".',
  },
]

/**
 * News section (/news and /news/<area>). Labels only: every article comes from the News
 * collection (published only); nothing is invented here.
 */
export const newsPage = {
  slug: 'news',
  title: { kn: 'ಸುದ್ದಿ', en: 'News' },
  blocks: [
    {
      blockType: 'pageHero' as const,
      shared: { showBreadcrumb: true, accentLine: true },
      localized: {
        title: { kn: 'ಸುದ್ದಿ ಮತ್ತು ಪ್ರಕಟಣೆಗಳು', en: 'News & Announcements' },
        subtitle: {
          kn: 'ನಿರ್ಣಾ, ಬೀದರ್ ಜಿಲ್ಲೆ, ಕರ್ನಾಟಕ ಮತ್ತು ಭಾರತದ ಇತ್ತೀಚಿನ ಸುದ್ದಿ.',
          en: 'The latest news from Nirna, Bidar district, Karnataka and India.',
        },
        breadcrumbLabel: { kn: 'ಸುದ್ದಿ', en: 'News' },
      },
    },
    {
      blockType: 'newsPortal' as const,
      shared: { pageSize: 9 },
      localized: {
        searchLabel: { kn: 'ಸುದ್ದಿ ಹುಡುಕಿ', en: 'Search news' },
        searchPlaceholder: { kn: 'ಸುದ್ದಿ ಹುಡುಕಿ…', en: 'Search news…' },
        searchButton: { kn: 'ಹುಡುಕಿ', en: 'Search' },
        clearLabel: { kn: 'ತೆರವುಗೊಳಿಸಿ', en: 'Clear' },
        resultsFor: { kn: 'ಹುಡುಕಾಟದ ಫಲಿತಾಂಶ:', en: 'Showing results for' },
        allLocationsLabel: { kn: 'ಎಲ್ಲಾ', en: 'All' },
        nirnaLabel: { kn: 'ನಿರ್ಣಾ', en: 'Nirna' },
        bidarLabel: { kn: 'ಬೀದರ್', en: 'Bidar' },
        karnatakaLabel: { kn: 'ಕರ್ನಾಟಕ', en: 'Karnataka' },
        indiaLabel: { kn: 'ಭಾರತ', en: 'India' },
        allCategoriesLabel: { kn: 'ಎಲ್ಲಾ ವಿಭಾಗಗಳು', en: 'All categories' },
        villageLabel: { kn: 'ಗ್ರಾಮದ ಸುದ್ದಿ', en: 'Village News' },
        educationLabel: { kn: 'ಶಿಕ್ಷಣ', en: 'Education' },
        healthcareLabel: { kn: 'ಆರೋಗ್ಯ', en: 'Healthcare' },
        developmentLabel: { kn: 'ಗ್ರಾಮಾಭಿವೃದ್ಧಿ', en: 'Village Development' },
        governmentLabel: { kn: 'ಸರ್ಕಾರಿ ಪ್ರಕಟಣೆಗಳು', en: 'Government Announcements' },
        cultureLabel: { kn: 'ಸಂಸ್ಕೃತಿ ಮತ್ತು ಹಬ್ಬಗಳು', en: 'Culture and Festivals' },
        sportsLabel: { kn: 'ಕ್ರೀಡೆ', en: 'Sports' },
        otherLabel: { kn: 'ಇತರೆ', en: 'Other' },
        featuredHeading: { kn: 'ಪ್ರಮುಖ ಸುದ್ದಿ', en: 'Featured News' },
        latestHeading: { kn: 'ಇತ್ತೀಚಿನ ಸುದ್ದಿ', en: 'Latest News' },
        announcementsHeading: { kn: 'ಪ್ರಕಟಣೆಗಳು', en: 'Announcements' },
        announcementsEmptyText: { kn: 'ಇನ್ನೂ ಯಾವುದೇ ಪ್ರಕಟಣೆಗಳಿಲ್ಲ.', en: 'No announcements yet.' },
        emptyText: {
          kn: 'ಸುದ್ದಿ ಪ್ರಕಟವಾದ ನಂತರ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.',
          en: 'News will appear here once it is published.',
        },
        noResultsText: { kn: 'ಹೊಂದುವ ಸುದ್ದಿ ಇಲ್ಲ.', en: 'No news matches your selection.' },
        readMoreLabel: { kn: 'ಇನ್ನಷ್ಟು ಓದಿ', en: 'Read more' },
        nirnaBadge: { kn: 'ನಿರ್ಣಾ ವರದಿ', en: 'NIRNA Reporter' },
        externalBadge: { kn: 'ಬಾಹ್ಯ ಮೂಲ', en: 'External source' },
        previousLabel: { kn: 'ಹಿಂದಿನ', en: 'Previous' },
        nextLabel: { kn: 'ಮುಂದಿನ', en: 'Next' },
        pageLabel: { kn: 'ಪುಟ {page} / {total}', en: 'Page {page} of {total}' },
      },
      groups: {
        article: {
          byLabel: { kn: 'ವರದಿ:', en: 'By' },
          publishedLabel: { kn: 'ಪ್ರಕಟಿತ:', en: 'Published' },
          updatedLabel: { kn: 'ನವೀಕರಿಸಲಾಗಿದೆ:', en: 'Updated' },
          imageCreditLabel: { kn: 'ಚಿತ್ರ:', en: 'Photo:' },
          sourceLabel: { kn: 'ಮೂಲ', en: 'Source' },
          readOriginalLabel: { kn: 'ಪೂರ್ಣ ಲೇಖನ ಓದಿ', en: 'Read the full article' },
          originalPublishedLabel: { kn: 'ಮೂಲ ಪ್ರಕಟಣೆ:', en: 'Originally published' },
          externalNote: {
            kn: 'ಇದು {source} ಪ್ರಕಟಿಸಿದ ಸುದ್ದಿಯ ಕಿರು ಪರಿಚಯ, ನಿರ್ಣಾದ ಸ್ವಂತ ವರದಿಯಲ್ಲ. ಪೂರ್ಣ ಲೇಖನವನ್ನು ಅವರ ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಓದಿ.',
            en: 'This is a short pointer to news published by {source}. It is not NIRNA’s own reporting. Read the full article on their website.',
          },
          shareLabel: { kn: 'ಹಂಚಿಕೊಳ್ಳಿ', en: 'Share' },
          copyLinkLabel: { kn: 'ಲಿಂಕ್ ನಕಲಿಸಿ', en: 'Copy link' },
          copiedLabel: { kn: 'ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ', en: 'Link copied' },
          whatsappLabel: { kn: 'ವಾಟ್ಸಾಪ್', en: 'WhatsApp' },
          viewPictureLabel: { kn: 'ಪೂರ್ಣ ಗಾತ್ರದಲ್ಲಿ ನೋಡಿ', en: 'View full size' },
          downloadLabel: { kn: 'ಚಿತ್ರ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ', en: 'Download picture' },
          closeLabel: { kn: 'ಮುಚ್ಚಿ', en: 'Close' },
          relatedHeading: { kn: 'ಸಂಬಂಧಿತ ಸುದ್ದಿ', en: 'Related News' },
          backLabel: { kn: 'ಎಲ್ಲಾ ಸುದ್ದಿ', en: 'All news' },
          unavailableTitle: { kn: 'ಕನ್ನಡದಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ', en: 'Not available in English' },
          unavailableText: {
            kn: 'ಈ ಲೇಖನವನ್ನು ಇನ್ನೂ ಕನ್ನಡದಲ್ಲಿ ಬರೆಯಲಾಗಿಲ್ಲ.',
            en: 'This article has not been written in English yet.',
          },
          readInOtherLabel: { kn: 'ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಓದಿ', en: 'Read it in Kannada' },
        },
      },
    },
    {
      blockType: 'upcomingEvents' as const,
      shared: { limit: 4 },
      localized: {
        heading: { kn: 'ಮುಂಬರುವ ಕಾರ್ಯಕ್ರಮಗಳು', en: 'Upcoming Events' },
        emptyText: {
          kn: 'ಮುಂಬರುವ ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಲಾಗುವುದು.',
          en: 'Upcoming events will be listed here.',
        },
      },
      // Typed so this page's blocks keep one shape (the News portal has its own groups).
      groups: { detail: EVENT_PAGE_LABELS } as Record<string, Record<string, L>>,
    },
  ],
}
