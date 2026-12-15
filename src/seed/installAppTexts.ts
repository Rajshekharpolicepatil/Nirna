import type { Locale } from '@/i18n/config'

/**
 * Site Settings › Install as app: starting words (same as migration 20261215_092002_pwa_install,
 * which fills them on existing databases). Edit them in the admin afterwards.
 */
export const installAppTexts: Record<Locale, Record<string, string>> = {
  kn: {
    appName: 'ನಿರ್ಣಾ',
    heading: 'ನಿರ್ಣಾ ಆ್ಯಪ್ ಪಡೆಯಿರಿ',
    installText: 'ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಿಂದ ಒಂದೇ ಸ್ಪರ್ಶದಲ್ಲಿ ತೆರೆಯಿರಿ; ನಿಧಾನ ಇಂಟರ್ನೆಟ್‌ನಲ್ಲೂ ಬೇಗ ತೆರೆಯುತ್ತದೆ.',
    iosText: '{share} ಒತ್ತಿ, ನಂತರ “ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಸೇರಿಸಿ” (Add to Home Screen) ಆಯ್ಕೆಮಾಡಿ.',
    shareLabel: 'ಹಂಚಿಕೊಳ್ಳಿ (Share)',
    installButton: 'ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ',
    laterButton: 'ಈಗ ಬೇಡ',
    closeLabel: 'ಮುಚ್ಚಿ',
    updateText: 'ವೆಬ್‌ಸೈಟ್‌ನ ಹೊಸ ಆವೃತ್ತಿ ಸಿದ್ಧವಿದೆ.',
    updateButton: 'ನವೀಕರಿಸಿ',
    offlineHeading: 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲ',
    offlineText: 'ಈ ಪುಟ ತೆರೆಯಲು ಇಂಟರ್ನೆಟ್ ಬೇಕು. ಸಂಪರ್ಕ ಮರಳಿದಾಗ ಪುಟ ತಾನಾಗಿಯೇ ತೆರೆಯುತ್ತದೆ.',
    offlineRetry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  },
  en: {
    appName: 'Nirna',
    heading: 'Get the Nirna app',
    installText: 'Open it from your home screen in one tap. Loads quickly even on slow internet.',
    iosText: 'Tap {share}, then “Add to Home Screen”.',
    shareLabel: 'Share',
    installButton: 'Install',
    laterButton: 'Not now',
    closeLabel: 'Close',
    updateText: 'A new version of the website is ready.',
    updateButton: 'Update',
    offlineHeading: 'No internet connection',
    offlineText: 'This page needs the internet. It opens by itself when the connection is back.',
    offlineRetry: 'Try again',
  },
}
