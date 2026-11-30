import type { Metadata } from 'next'

import { RenderBlocks, type LayoutBlock } from '@/blocks/RenderBlocks'
import { Storefront } from '@/components/shop/Storefront'
import { getHomepage, getSeoDefaults } from '@/lib/data/globals'
import { buildMetadata } from '@/lib/seo/metadata'

export async function generateMetadata(): Promise<Metadata> {
  const [home, seo] = await Promise.all([getHomepage(), getSeoDefaults()])
  return buildMetadata({ path: '/', title: seo.defaultTitle, meta: home.meta, absoluteTitle: true })
}

/** Home: portada, vidriera de la tienda y el resto de las secciones (editables en el panel). */
export default async function HomePage() {
  const home = await getHomepage()
  const sections = (home.sections ?? []) as LayoutBlock[]
  const hero = sections[0]?.blockType === 'hero' ? 1 : 0
  return (
    <>
      {hero > 0 && <RenderBlocks blocks={sections.slice(0, 1)} />}
      <Storefront />
      <RenderBlocks blocks={sections.slice(hero)} />
    </>
  )
}
