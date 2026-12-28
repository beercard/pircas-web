import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ProductCard } from '@/components/cards/ProductCard'
import { ProductConfigurator } from '@/components/catalog/ProductConfigurator'
import { ProductGallery } from '@/components/catalog/ProductGallery'
import { RichText } from '@/components/cms/RichText'
import { BuyBox } from '@/components/shop/AddToCart'
import { RecentlyViewed } from '@/components/shop/RecentlyViewed'
import { ProductRow } from '@/components/shop/ShopProductCard'
import { JsonLd } from '@/components/seo/JsonLd'
import { Accordion, SpecRows } from '@/components/ui/Accordion'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Chips } from '@/components/ui/Chips'
import { CmsImage } from '@/components/ui/CmsImage'
import { Facts } from '@/components/ui/Facts'
import { getProductBySlug, getProducts } from '@/lib/data/catalog'
import { getSiteSettings } from '@/lib/data/globals'
import { isPopulated } from '@/lib/data/populated'
import { hasMediaImage, toGalleryImages } from '@/lib/media'
import { pathFor, ROUTES } from '@/lib/routes'
import { productJsonLd } from '@/lib/seo/jsonld'
import { productSeoDescription, productSeoTitle } from '@/lib/seo/describe'
import { buildMetadata } from '@/lib/seo/metadata'
import { getShopConfig, toShopProduct } from '@/lib/shop/config'
import { formatPrice } from '@/lib/shop/pricing'
import { getWhatsAppConfig } from '@/lib/whatsapp'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug)
  if (!product) return {}
  const shopConfig = await getShopConfig()
  const shop = shopConfig.enabled ? toShopProduct(product, shopConfig) : null
  return buildMetadata({
    path: pathFor('products', product.slug),
    title: productSeoTitle(product, shop),
    description: productSeoDescription(product, shop),
    image: product.featuredImage,
    meta: product.meta,
  })
}

export default async function ProductPage({ params }: Props) {
  const product = await getProductBySlug((await params).slug)
  if (!product) notFound()

  // "También te puede interesar": los elegidos en el panel (o por la importación) y, si no
  // hay, los de la misma categoría. Se leen aparte para traer solo los publicados.
  const pickedIds = [
    ...new Set(
      (product.relatedProducts ?? [])
        .map((r) => (typeof r === 'number' ? r : r?.id))
        .filter((id): id is number => typeof id === 'number' && id !== product.id),
    ),
  ]
  const [site, shopConfig, inShop] = await Promise.all([
    getSiteSettings(),
    getShopConfig(),
    // La misma lectura que ya usa el menú: no suma una consulta por cada ficha.
    getProducts({ shop: true, limit: 2000 }),
  ])
  const categoryId = isPopulated(product.category) ? product.category.id : undefined
  const shopSiblings = inShop.filter(
    (p) =>
      p.id !== product.id &&
      (!categoryId || (isPopulated(p.category) ? p.category.id : p.category) === categoryId),
  )
  const shopPicked = inShop.filter((p) => pickedIds.includes(p.id))
  // Solo si faltan (tienda cerrada o productos que no se venden online) se consulta la base.
  const [sameCategory, picked] = await Promise.all([
    shopConfig.enabled && shopSiblings.length
      ? shopSiblings.slice(0, 24)
      : getProducts({ categoryId, excludeId: product.id, limit: 24 }),
    shopPicked.length === pickedIds.length
      ? shopPicked
      : getProducts({ ids: pickedIds, limit: pickedIds.length }),
  ])
  const category = isPopulated(product.category) ? product.category : null
  const parentCategory = category && isPopulated(category.parent) ? category.parent : null
  const shopProduct = shopConfig.enabled ? toShopProduct(product, shopConfig, { full: true }) : null
  const line = isPopulated(product.line) ? product.line : null
  const path = pathFor('products', product.slug)

  const images = toGalleryImages([product.featuredImage, ...(product.gallery ?? [])])
  // La ficha técnica del producto ya no se muestra (queda la descripción); sí los paneles
  // generales del sitio (garantía, envíos…).
  const panels = (site.productInfoPanels ?? [])
    .map((p) => ({ title: p.title, rows: p.rows ?? [] }))
    .filter((p) => p.rows.length)

  const wa = getWhatsAppConfig(site)
  // En el orden en que se cargaron.
  const pickedInOrder = pickedIds.flatMap((id) => picked.find((p) => p.id === id) ?? [])
  const toShop = (list: typeof sameCategory) =>
    shopConfig.enabled ? list.flatMap((p) => toShopProduct(p, shopConfig) ?? []).slice(0, 8) : []
  const pickedShop = toShop(pickedInOrder)
  const related = pickedShop.length || pickedInOrder.length ? pickedInOrder : sameCategory
  const relatedShop = pickedShop.length ? pickedShop : toShop(sameCategory)
  const deliveryOption = shopConfig.shipping.find((m) => m.type === 'delivery')
  const pickupOption = shopConfig.shipping.find((m) => m.type === 'pickup')
  const shippingNote = deliveryOption
    ? deliveryOption.freeFrom && !deliveryOption.quoteLater
      ? `Envío gratis desde ${formatPrice(deliveryOption.freeFrom)}.`
      : [`${deliveryOption.label}.`, deliveryOption.description].filter(Boolean).join(' ')
    : null
  const pickupNote = pickupOption
    ? [`${pickupOption.label} gratis.`, pickupOption.description].filter(Boolean).join(' ')
    : null
  const hasApplications = Boolean(
    product.applicationsIntro ||
    product.applications?.length ||
    hasMediaImage(product.applicationImage),
  )
  const crumbs = [
    { name: 'Tienda', path: ROUTES.shop },
    ...(parentCategory
      ? [{ name: parentCategory.name, path: pathFor('product-categories', parentCategory.slug) }]
      : []),
    ...(category
      ? [{ name: category.name, path: pathFor('product-categories', category.slug) }]
      : []),
    { name: product.name, path },
  ]

  return (
    <>
      <JsonLd data={productJsonLd(product, path, site.brandName, shopProduct)} />

      <section className="bg-paper pt-4 pb-10 lg:pt-8 lg:pb-16">
        <div className="container-site flex flex-col gap-4 lg:gap-6">
          <div className="hidden sm:block">
            <Breadcrumbs items={crumbs} />
          </div>
          {/* Celular: fotos → datos y compra → descripción. Desktop: la descripción va debajo de las fotos. */}
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-[clamp(2rem,3.5vw,4rem)]">
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
              <ProductGallery images={images} name={product.name} />
            </div>
            <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              {(category || line) && (
                <p className="text-sm font-normal text-muted">
                  {/* Categoría principal y subcategoría: "Puerta balcón › Modena". */}
                  {[[parentCategory?.name, category?.name].filter(Boolean).join(' › '), line?.name]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              <h1 className="text-[clamp(1.375rem,1.1rem+1.2vw,2.125rem)] leading-tight tracking-[-0.02em]">
                {product.name}
              </h1>
              {shopProduct ? (
                <>
                  <BuyBox
                    product={shopProduct}
                    whatsappNumber={wa.number}
                    shippingNote={shippingNote}
                    pickupNote={pickupNote}
                  />
                  {product.shortDescription && (
                    <p className="max-w-[60ch] border-t border-line pt-5 text-[0.9375rem] leading-[1.7] font-normal text-muted">
                      {product.shortDescription}
                    </p>
                  )}
                  <Facts facts={product.facts} />
                </>
              ) : (
                <>
                  {product.shortDescription && (
                    <p className="max-w-[52ch] text-base leading-[1.7] font-normal text-muted">
                      {product.shortDescription}
                    </p>
                  )}
                  <ProductConfigurator
                    configurations={(product.configurations ?? []).map((c) => c.text)}
                    whatsappNumber={wa.number}
                    productName={product.name}
                  />
                </>
              )}
              {panels.length > 0 && (
                <Accordion
                  name="product-specs"
                  className="mt-2.5"
                  items={panels.map((p, i) => ({
                    id: `${i}-${p.title}`,
                    title: p.title,
                    content: <SpecRows rows={p.rows} />,
                  }))}
                />
              )}
            </div>
            {product.description?.root?.children?.length ? (
              <div className="flex flex-col gap-4 border-t border-line pt-6 lg:col-start-1 lg:row-start-2">
                <h2 className="eyebrow">Descripción</h2>
                <RichText data={product.description} className="text-base" />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {hasApplications && (
        <section className="bg-stone py-[clamp(3.25rem,6vw,6.875rem)]">
          <div className="container-site grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] items-center gap-[clamp(1.875rem,4vw,4.375rem)]">
            <div className="flex flex-col gap-5">
              <h2 className="text-h3">Dónde funciona mejor</h2>
              {product.applicationsIntro && (
                <p className="max-w-[48ch] text-[0.97rem] leading-[1.7] font-normal text-muted">
                  {product.applicationsIntro}
                </p>
              )}
              <Chips
                items={(product.applications ?? []).map((a) => ({ id: a.id, label: a.text }))}
              />
            </div>
            {hasMediaImage(product.applicationImage) && (
              <div className="relative aspect-[16/11] overflow-hidden">
                <CmsImage
                  media={product.applicationImage}
                  fill
                  sizes="(min-width: 1024px) 45vw, 100vw"
                />
              </div>
            )}
          </div>
        </section>
      )}

      {(relatedShop.length > 0 || related.length > 0) && (
        <section className="bg-paper py-10">
          <div className="container-site flex flex-col gap-4">
            <h2 className="text-xl tracking-[-0.02em] sm:text-2xl">También te puede interesar</h2>
            {relatedShop.length > 0 ? (
              <ProductRow products={relatedShop} />
            ) : (
              <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
                {related.slice(0, 4).map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} showDescription={false} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
      {shopProduct && (
        <RecentlyViewed
          current={{
            id: shopProduct.id,
            slug: shopProduct.slug,
            name: shopProduct.name,
            image: shopProduct.image?.url ?? null,
            price: shopProduct.price.list,
            from: shopProduct.priceVaries,
          }}
        />
      )}
    </>
  )
}
