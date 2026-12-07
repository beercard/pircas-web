import { cn } from '@/lib/cn'
import type { ShopProduct } from '@/lib/shop/config'
import { cashLabel, formatPrice, type PriceBreakdown } from '@/lib/shop/pricing'

/** Precio de la ficha: anterior tachado + % OFF, precio final, cuotas y precio en efectivo. */
export function PriceBlock({ price }: { price: PriceBreakdown }) {
  return (
    <div className="flex flex-col gap-1.5">
      {price.compareAt && (
        <p className="text-base font-normal text-muted">
          <span className="sr-only">Precio anterior: </span>
          <s>{formatPrice(price.compareAt)}</s>
        </p>
      )}
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[clamp(1.875rem,1.5rem+1.6vw,2.625rem)] leading-none font-semibold tracking-[-0.02em] text-ink tabular-nums">
          {formatPrice(price.list)}
        </span>
        {price.offPercent > 0 && (
          <span className="text-lg font-semibold text-success">{price.offPercent}% OFF</span>
        )}
      </p>
      {price.installments > 1 && (
        <p className="text-base font-normal text-ink">
          {price.installments} cuotas sin interés de{' '}
          <span className="font-semibold whitespace-nowrap">
            {formatPrice(price.installmentAmount)}
          </span>
        </p>
      )}
      {price.transfer < price.list && (
        <p className="text-lg font-semibold text-success">
          {formatPrice(price.transfer)} <span className="font-normal">{cashLabel(price)}</span>
        </p>
      )}
    </div>
  )
}

/**
 * Precio de la tarjeta: un dato por renglón y textos cortos, para que en la grilla de dos
 * columnas del celular nada se corte ni quede amontonado.
 */
export function CardPrice({ price, from }: { price: PriceBreakdown; from?: boolean }) {
  const small = 'text-[0.6875rem] leading-none font-normal whitespace-nowrap sm:text-[0.8125rem]'
  return (
    <div className="flex flex-col gap-[0.4375rem] sm:gap-2">
      {(from || price.compareAt) && (
        <p className={cn(small, 'text-muted')}>
          {from && 'Desde '}
          {price.compareAt && (
            <>
              <span className="sr-only">Precio anterior: </span>
              <s>{formatPrice(price.compareAt)}</s>
            </>
          )}
        </p>
      )}
      <p className="text-[1.0625rem] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-ink tabular-nums sm:text-[1.375rem]">
        {formatPrice(price.list)}
      </p>
      {price.installments > 1 && (
        // Puede ocupar dos renglones en la grilla del celular; el monto nunca se corta.
        <p className={cn(small, 'leading-[1.35] whitespace-normal text-ink')}>
          {price.installments} cuotas de{' '}
          <span className="font-semibold whitespace-nowrap">
            {formatPrice(price.installmentAmount)}
          </span>{' '}
          sin interés
        </p>
      )}
      {price.transfer < price.list && (
        <p className={cn(small, 'leading-[1.35] whitespace-normal text-success')}>
          <span className="font-semibold whitespace-nowrap">{formatPrice(price.transfer)}</span> en
          efectivo
        </p>
      )}
    </div>
  )
}

/** Carteles sobre la foto: oferta, 2x1, sin stock, destacado. */
export function ProductBadges({ product }: { product: ShopProduct }) {
  const out = product.availability === 'out_of_stock'
  const off = product.price.offPercent
  const badge =
    'px-1.5 py-1 text-[0.5625rem] leading-none font-semibold text-white sm:px-2 sm:text-[0.6875rem]'
  if (!out && !off && !product.promo && !product.featured) return null
  return (
    <span className="pointer-events-none absolute top-0 left-0 z-[1] flex flex-col items-start gap-1 p-1.5 sm:p-2">
      {out && <span className={cn(badge, 'bg-ink-deep')}>Sin stock</span>}
      {!out && off > 0 && (
        <span className={cn(badge, 'rounded-door bg-brand pr-3.5')}>{off}% OFF</span>
      )}
      {!out && product.promo && (
        <span className={cn(badge, 'bg-success')}>{product.promo.label}</span>
      )}
      {!out && !off && !product.promo && product.featured && (
        <span className={cn(badge, 'bg-ink')}>Destacado</span>
      )}
    </span>
  )
}
