import type { AchieversListBlock } from '@/payload-types'

/** Field and level names from the CMS, keyed by stored value. */
export function achieverLabels(b: AchieversListBlock) {
  return {
    field: {
      education: b.educationLabel ?? '',
      sports: b.sportsLabel ?? '',
      agriculture: b.agricultureLabel ?? '',
      arts: b.artsLabel ?? '',
      'government-job': b.governmentJobLabel ?? '',
      defence: b.defenceLabel ?? '',
      'social-service': b.socialServiceLabel ?? '',
      other: b.otherLabel ?? '',
    } as Record<string, string>,
    level: {
      village: b.villageLevel ?? '',
      taluk: b.talukLevel ?? '',
      district: b.districtLevel ?? '',
      state: b.stateLevel ?? '',
      national: b.nationalLevel ?? '',
      international: b.internationalLevel ?? '',
    } as Record<string, string>,
  }
}
