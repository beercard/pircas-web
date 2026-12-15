import Image from 'next/image'
import Link from 'next/link'

import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder'
import { cn } from '@/lib/cn'
import type { ShopProduct } from '@/lib/shop/config'
import { AVAILABILITY } from '@/lib/shop/options'
import { pathFor } from '@/lib/routes'

import { QuickAddButton } from './AddToCart'
import { CardPrice, ProductBadges } from './Price'

/** Tarjeta de producto: foto, precio, cuotas, precio en efectivo y botón de compra. */
export function ShopProductCard({
  product,
  priority,
}: {
  product: ShopProduct
  priority?: boolean
}) {
  const href = pathFor('products', product.slug)
  // "Stock · retiro inmediato" / "A pedido" (sin stock va como cartel sobre la foto).
  const availability = product.partialStock
    ? 'Stock en algunas medidas'
    : product.availability === 'in_stock' || product.availability === 'made_to_order'
      ? AVAILABILITY.find((a) => a.value === product.availability)?.label
      : null
  return (
    <article className="group relative flex h-full flex-col border border-ink/10 bg-white transition-[border-color,box-shadow] duration-300 hover:border-ink/40 hover:shadow-float">
      {/* La foto es un enlace propio a la ficha (en cualquier pantalla), aparte del título. */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        draggable={false}
        className="relative z-[1] block aspect-[3/2] overflow-hidden bg-stone [-webkit-touch-callout:none] sm:aspect-[4/3]"
      >
        {product.image ? (
          <Image
            src={product.image.url}
            alt=""
            fill
            priority={priority}
            draggable={false}
            sizes="(min-width: 1280px) 300px, (min-width: 768px) 30vw, 50vw"
            className="object-contain object-center transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <ImagePlaceholder />
        )}
        <ProductBadges product={product} />
      </Link>
      <div className="flex flex-1 flex-col gap-2 px-2.5 pt-3 pb-2.5 sm:gap-2.5 sm:p-4">
        <h3 className="line-clamp-3 text-xs leading-[1.4] font-medium break-words sm:text-base sm:leading-snug">
          {/* Toda la tarjeta lleva a la ficha (el botón queda por encima). */}
          <Link href={href} className="after:absolute after:inset-0 hover:text-brand">
            {product.name}
          </Link>
        </h3>
        {(product.measure || product.measureCount > 1) && (
          <p className="text-[0.625rem] leading-none font-normal text-muted sm:text-xs">
            {product.measure ?? `${product.measureCount} medidas`}
          </p>
        )}
        {availability && (
          <p
            className={cn(
              'flex items-start gap-1.5 text-[0.625rem] leading-[1.3] font-medium sm:text-xs',
              product.availability === 'in_stock' ? 'text-success' : 'text-muted',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-[0.2em] size-1.5 shrink-0 rounded-full sm:size-2',
                product.availability === 'in_stock' ? 'bg-success' : 'bg-muted',
              )}
            />
            {availability}
          </p>
        )}
        <div className="mt-auto flex flex-col gap-3 pt-2">
          <CardPrice price={product.price} from={product.priceVaries} />
          <QuickAddButton product={product} />
        </div>
      </div>
    </article>
  )
}

/** Carrusel horizontal (celular) que pasa a grilla en desktop. */
export function ProductRow({ products }: { products: ShopProduct[] }) {
  return (
    <ul className="-mx-gutter flex snap-x snap-mandatory scroll-px-[var(--spacing-gutter)] [scrollbar-width:none] gap-2 overflow-x-auto px-gutter pb-2 sm:gap-3 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
      {products.map((p) => (
        <li
          key={p.id}
          className="w-[46vw] max-w-[17rem] shrink-0 snap-start lg:w-auto lg:max-w-none"
        >
          <ShopProductCard product={p} />
        </li>
      ))}
    </ul>
  )
}
