import type { Locale } from '@/i18n/config'

/**
 * Site Settings › Corrections notice: starting words (same as migration
 * 20261217_051527_posters_and_corrections). The WhatsApp number and email are left empty on
 * purpose: the notice stays hidden until someone fills them in the admin.
 */
export const correctionsTexts: Record<Locale, Record<string, string>> = {
  kn: {
    heading: 'ನಿರ್ಣಾ ಮಾಹಿತಿಯನ್ನು ಸರಿಯಾಗಿಡಲು ಸಹಾಯ ಮಾಡಿ',
    message:
      'ಈ ಜಾಲತಾಣದಲ್ಲಿನ ಮಾಹಿತಿ ಮತ್ತು ಚಿತ್ರಗಳನ್ನು ಸಂಶೋಧನೆ ಮತ್ತು ಗ್ರಾಮಸ್ಥರೊಂದಿಗಿನ ಮಾತುಕತೆಯಿಂದ ಸಂಗ್ರಹಿಸಲಾಗಿದೆ. ಕೆಲವು ವಿವರಗಳು ಅಪೂರ್ಣ ಅಥವಾ ಹಳೆಯದಾಗಿರಬಹುದು. ತಪ್ಪು ಕಂಡುಬಂದರೆ ಅಥವಾ ಹೆಚ್ಚಿನ ಮಾಹಿತಿ ನೀಡಬಹುದಾದರೆ ದಯವಿಟ್ಟು ನಮಗೆ ತಿಳಿಸಿ.',
    whatsappButton: 'ವಾಟ್ಸಾಪ್',
    emailButton: 'ಇಮೇಲ್',
    okButton: 'ಸರಿ',
    boxHeading: 'ಈ ಪುಟದಲ್ಲಿ ತಪ್ಪು ಕಂಡಿತೇ?',
    boxText: 'ನಮಗೆ ತಿಳಿಸಿ, ನಾವು ಸರಿಪಡಿಸುತ್ತೇವೆ.',
    messageTemplate: '"{page}" ಪುಟಕ್ಕೆ ತಿದ್ದುಪಡಿ: {url}',
  },
  en: {
    heading: 'Help us keep Nirna’s information correct',
    message:
      'The information and photos on this website were gathered from research and from talking with villagers. Some details may be incomplete or out of date. If you spot a mistake, or can add something, please tell us.',
    whatsappButton: 'WhatsApp',
    emailButton: 'Email',
    okButton: 'OK, got it',
    boxHeading: 'Spotted a mistake on this page?',
    boxText: 'Tell us and we’ll correct it.',
    messageTemplate: 'Correction for the page "{page}": {url}',
  },
}
