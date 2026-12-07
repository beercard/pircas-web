import { CategoryCard } from '@/components/cards/CategoryCard'
import { CmsLink } from '@/components/cms/CmsLink'
import { Section, isDark } from '@/components/ui/Section'
import { SectionHeading } from '@/components/ui/SectionHeading'
import type { ProductCategoriesBlock as ProductCategoriesBlockData } from '@/payload-types'
import { getProductCategories, getUsedCategoryIds, parentCategoryId } from '@/lib/data/catalog'
import type { CmsLink as CmsLinkData } from '@/lib/links'
import { getShopConfig } from '@/lib/shop/config'

import { orderByIds } from '../order'

/** "También hacemos": mosaicos cuadrados de categorías. */
export async function ProductCategoriesBlock({
  eyebrow,
  title,
  intro,
  categories,
  cta,
  settings,
}: ProductCategoriesBlockData) {
  const ids = (categories ?? []).map((c) => (typeof c === 'object' ? c.id : c))
  const shop = await getShopConfig()
  const [all, used] = await Promise.all([getProductCategories(), getUsedCategoryIds(shop.enabled)])
  // Con productos: la categoría misma o alguna de sus subcategorías.
  const hasProducts = (id: number) =>
    used.has(id) || all.some((c) => parentCategoryId(c) === id && used.has(c.id))
  const chosen = orderByIds(
    all.filter((c) => ids.includes(c.id)),
    ids,
  ).filter((c) => hasProducts(c.id))
  // Sin elección (o si lo elegido quedó casi vacío): las categorías principales con productos.
  const docs =
    chosen.length >= 3
      ? chosen
      : all.filter((c) => parentCategoryId(c) === null && hasProducts(c.id))
  if (!docs.length) return null

  return (
    <Section settings={settings}>
      <div className="container-site flex flex-col gap-[clamp(2rem,4vw,3.5rem)]">
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          intro={intro}
          action={
            cta?.label ? (
              <CmsLink
                link={{ ...(cta as CmsLinkData), appearance: 'link' }}
                dark={isDark(settings)}
                arrow
              />
            ) : undefined
          }
        />
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12.5rem),1fr))] gap-2.5">
          {docs.map((cat) => (
            <li key={cat.id}>
              <CategoryCard category={cat} />
            </li>
          ))}
        </ul>
      </div>
    </Section>
  )
}
