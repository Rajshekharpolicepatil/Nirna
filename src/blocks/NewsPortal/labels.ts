import type { NewsPortalBlock } from '@/payload-types'

/** Location / category labels from the block (CMS), keyed by stored value. */
export function portalLabels(b: NewsPortalBlock) {
  return {
    location: {
      nirna: b.nirnaLabel ?? '',
      bidar: b.bidarLabel ?? '',
      karnataka: b.karnatakaLabel ?? '',
      india: b.indiaLabel ?? '',
    } as Record<string, string>,
    category: {
      village: b.villageLabel ?? '',
      education: b.educationLabel ?? '',
      healthcare: b.healthcareLabel ?? '',
      development: b.developmentLabel ?? '',
      government: b.governmentLabel ?? '',
      culture: b.cultureLabel ?? '',
      sports: b.sportsLabel ?? '',
      achievement: b.achievementLabel ?? '',
      other: b.otherLabel ?? '',
    } as Record<string, string>,
  }
}
