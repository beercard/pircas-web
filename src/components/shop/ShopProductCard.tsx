import Image from 'next/image'
import Link from 'next/link'

import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder'
import type { ShopProduct } from '@/lib/shop/config'
import { pathFor } from '@/lib/routes'

import { QuickAddButton } from './AddToCart'
import { CardPrice, ProductBadges } from './Price'

/** Tarjeta de producto: foto, precio, cuotas, transferencia y botón de compra. */
export function ShopProductCard({
  product,
  priority,
}: {
  product: ShopProduct
  priority?: boolean
}) {
  const href = pathFor('products', product.slug)
  return (
    <article className="group relative flex h-full flex-col border border-ink/10 bg-white transition-[border-color,box-shadow] duration-300 hover:border-ink/40 hover:shadow-float">
      <div className="relative aspect-[3/2] overflow-hidden bg-stone sm:aspect-[4/3]">
        {product.image ? (
          <Image
            src={product.image.url}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1280px) 300px, (min-width: 768px) 30vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <ImagePlaceholder />
        )}
        <ProductBadges product={product} />
      </div>
      <div className="flex flex-1 flex-col gap-2 px-2.5 pt-3 pb-2.5 sm:gap-2.5 sm:p-4">
        <h3 className="line-clamp-3 text-xs leading-[1.4] font-medium sm:line-clamp-2 sm:text-base sm:leading-snug">
          {/* Toda la tarjeta lleva a la ficha (el botón queda por encima). */}
          <Link href={href} className="after:absolute after:inset-0 hover:text-brand">
            {product.name}
          </Link>
        </h3>
        {(product.measure || product.measureCount > 0 || product.colors.length > 0) && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.625rem] leading-none font-normal text-muted sm:text-xs">
            {product.measure && <span>{product.measure}</span>}
            {product.measureCount > 0 && (
              <span>
                {product.measureCount} {product.measureCount === 1 ? 'medida' : 'medidas'}
              </span>
            )}
            {product.colors.length > 0 && (
              <span className="flex items-center gap-1">
                <span className="sr-only">
                  Colores: {product.colors.map((c) => c.label).join(', ')}
                </span>
                {product.colors.map((c) => (
                  <span
                    key={c.value}
                    aria-hidden="true"
                    className="size-2.5 rounded-full border border-ink/25 sm:size-3"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </span>
            )}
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
