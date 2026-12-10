import type { Metadata } from 'next'

import { RenderBlocks, type LayoutBlock } from '@/blocks/RenderBlocks'
import { JsonLd } from '@/components/seo/JsonLd'
import { listCategories } from '@/lib/agents/catalog'
import { getHomepage, getSeoDefaults, getSiteSettings } from '@/lib/data/globals'
import { catalogJsonLd, serviceJsonLd } from '@/lib/seo/jsonld'
import { buildMetadata } from '@/lib/seo/metadata'

export async function generateMetadata(): Promise<Metadata> {
  const [home, seo] = await Promise.all([getHomepage(), getSeoDefaults()])
  return buildMetadata({ path: '/', title: seo.defaultTitle, meta: home.meta, absoluteTitle: true })
}

/** Home: secciones 100 % editables en Contenido → Home. */
export default async function HomePage() {
  const [home, categories, settings] = await Promise.all([
    getHomepage(),
    listCategories().catch(() => []),
    getSiteSettings(),
  ])
  return (
    <>
      <RenderBlocks blocks={home.sections as LayoutBlock[]} />
      <JsonLd
        data={[
          ...(categories.length ? [catalogJsonLd(categories.filter((c) => !c.parent))] : []),
          serviceJsonLd(settings.coverageArea),
        ]}
      />
    </>
  )
}
