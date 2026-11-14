import { type JsonLdNode, serializeJsonLd } from '@/seo/jsonLd'

/** Renders structured data for search engines; nothing when every node is empty. */
export function JsonLd({ nodes }: { nodes: (JsonLdNode | null | undefined)[] }) {
  const json = serializeJsonLd(nodes)
  if (!json) return null
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
