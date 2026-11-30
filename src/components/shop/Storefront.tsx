import { BadgePercent, CreditCard, ShieldCheck, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

import { getProductCategories, getProducts } from '@/lib/data/catalog'
import { ROUTES } from '@/lib/routes'
import { categoryIds, storeCategoryTree } from '@/lib/shop/catalog'
import { getShopConfig, toShopProduct, type ShopConfig } from '@/lib/shop/config'

import { ProductRow } from './ShopProductCard'

/** Ventajas de compra (salen de la configuración de la tienda). */
export function TrustBar({ config }: { config: ShopConfig }) {
  const delivery = config.shipping.some((m) => m.type === 'delivery')
  const pickup = config.shipping.some((m) => m.type === 'pickup')
  const items = [
    config.rules.installments > 1 && {
      icon: CreditCard,
      title: `${config.rules.installments} cuotas sin interés`,
      text: 'Con tarjeta',
    },
    config.rules.transferDiscount > 0 && {
      icon: BadgePercent,
      title: `${config.rules.transferDiscount}% OFF`,
      text: 'Por transferencia o efectivo',
    },
    (delivery || pickup) && {
      icon: Truck,
      title: delivery && pickup ? 'Envío o retiro' : delivery ? 'Envíos' : 'Retiro en taller',
      text: 'Elegís al finalizar la compra',
    },
    { icon: ShieldCheck, title: 'Directo de fábrica', text: 'Taller propio en Coronda' },
  ].filter((i) => i !== false)
  return (
    <section aria-label="Ventajas de compra" className="border-b border-line bg-white">
      <ul className="container-site grid grid-cols-2 gap-x-4 gap-y-4 py-4 lg:grid-cols-4 lg:py-5">
        {items.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-center gap-3">
            <Icon aria-hidden="true" className="size-6 shrink-0 text-brand" strokeWidth={1.6} />
            <span className="flex min-w-0 flex-col">
              <span className="text-[0.8125rem] leading-tight font-semibold sm:text-sm">
                {title}
              </span>
              <span className="text-xs font-normal text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Vidriera del inicio: ventajas, categorías, ofertas y destacados. */
export async function Storefront() {
  const [config, categories, docs] = await Promise.all([
    getShopConfig(),
    getProductCategories(),
    getProducts({ shop: true, limit: 300 }),
  ])
  if (!config.enabled) return null
  const all = docs
    .flatMap((d) => toShopProduct(d, config) ?? [])
    .filter((p) => p.availability !== 'out_of_stock')
  if (!all.length) return null
  const tree = storeCategoryTree(categories, all)
  const offers = all.filter((p) => p.price.offPercent > 0 || p.promo).slice(0, 8)
  const shown = new Set(offers.map((p) => p.id))
  const rest = all.filter((p) => !shown.has(p.id))
  const featured = [...rest.filter((p) => p.featured), ...rest.filter((p) => !p.featured)].slice(
    0,
    8,
  )
  const heading = 'text-[clamp(1.375rem,1.1rem+1.2vw,2.125rem)] leading-tight tracking-[-0.02em]'
  const more = 'shrink-0 text-sm font-semibold text-brand hover:underline'

  return (
    <>
      <TrustBar config={config} />
      <section className="bg-paper py-8 lg:py-12">
        <div className="container-site flex flex-col gap-10 lg:gap-14">
          {tree.length > 1 && (
            <div className="flex flex-col gap-4">
              <h2 className={heading}>Comprá por categoría</h2>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-5">
                {tree.map((c) => {
                  const ids = categoryIds(c)
                  const doc = categories.find((x) => x.id === c.id)
                  const own =
                    doc?.image && typeof doc.image === 'object'
                      ? (doc.image.sizes?.card?.url ?? doc.image.url)
                      : null
                  const image =
                    all.find((p) => p.categoryId !== null && ids.includes(p.categoryId))?.image
                      ?.url ?? own
                  return (
                    <li key={c.id}>
                      <Link
                        href={`${ROUTES.shop}?categoria=${encodeURIComponent(c.slug)}`}
                        className="group flex h-full flex-col border border-ink/10 bg-white hover:border-ink/40"
                      >
                        <span className="relative block aspect-[4/3] overflow-hidden bg-stone">
                          {image && (
                            <Image
                              src={image}
                              alt=""
                              fill
                              sizes="(min-width: 1024px) 260px, 33vw"
                              className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                            />
                          )}
                        </span>
                        <span className="flex flex-1 items-center justify-center px-1.5 py-2.5 text-center text-xs leading-tight font-semibold sm:text-sm">
                          {c.name}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          {offers.length > 0 && (
            <div className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className={heading}>Ofertas</h2>
                <Link href={`${ROUTES.shop}?oferta=1`} className={more}>
                  Ver todas
                </Link>
              </div>
              <ProductRow products={offers} />
            </div>
          )}
          {featured.length > 0 && (
            <div className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className={heading}>Destacados</h2>
                <Link href={ROUTES.shop} className={more}>
                  Ver todos
                </Link>
              </div>
              <ProductRow products={featured} />
            </div>
          )}
        </div>
      </section>
    </>
  )
}
