import { MapPreviewCard } from '@/components/homepage/MapPreviewCard'
import type { MapPreviewBlock as MapPreviewBlockProps } from '@/payload-types'

import { type BlockContext, numberFormat, toCTA } from '../shared'
import { countMapPoints } from '../VillageMap/mapData'

export async function MapPreviewBlockComponent({
  block,
  locale,
}: { block: MapPreviewBlockProps } & BlockContext) {
  // Same markers as the village map: only published items with VERIFIED coordinates.
  const count = await countMapPoints(locale)
  const statusText =
    count > 0 && block.availableText
      ? block.availableText.replace('{count}', numberFormat.format(count))
      : block.pendingText

  return (
    <MapPreviewCard
      heading={block.heading}
      subheading={block.subheading}
      statusText={statusText}
      cta={toCTA(block.cta, locale)}
    />
  )
}
