import type { SiteSetting } from '@/payload-types'

/** All words of the popup and update message, from Site Settings › Install as app. */
export type InstallTexts = {
  heading: string
  installText: string
  iosText: string
  shareLabel: string
  installButton: string
  laterButton: string
  closeLabel: string
  updateText: string
  updateButton: string
}

export function installTextsFrom(settings: Pick<SiteSetting, 'installApp'>): InstallTexts {
  const s = settings.installApp ?? {}
  return {
    heading: s.heading ?? '',
    installText: s.installText ?? '',
    iosText: s.iosText ?? '',
    shareLabel: s.shareLabel ?? '',
    installButton: s.installButton ?? '',
    laterButton: s.laterButton ?? '',
    closeLabel: s.closeLabel ?? '',
    updateText: s.updateText ?? '',
    updateButton: s.updateButton ?? '',
  }
}
