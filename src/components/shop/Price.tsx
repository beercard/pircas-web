import { cn } from '@/lib/cn'
import type { ShopProduct } from '@/lib/shop/config'
import { formatPrice, type PriceBreakdown } from '@/lib/shop/pricing'

/** Precio: anterior tachado + % OFF, precio final, cuotas y precio por transferencia. */
export function PriceBlock({
  price,
  from,
  size = 'card',
}: {
  price: PriceBreakdown
  /** Antepone "desde" (hay medidas con distinto precio). */
  from?: boolean
  size?: 'card' | 'detail'
}) {
  const detail = size === 'detail'
  return (
    <div className={cn('flex flex-col', detail ? 'gap-1.5' : 'gap-0.5')}>
      {price.compareAt && (
        <p
          className={cn(
            'font-normal text-muted',
            detail ? 'text-base' : 'text-xs sm:text-[0.8125rem]',
          )}
        >
          <span className="sr-only">Precio anterior: </span>
          <s>{formatPrice(price.compareAt)}</s>
        </p>
      )}
      <p className="flex flex-wrap items-baseline gap-x-2">
        {from && <span className="text-xs font-normal text-muted">desde</span>}
        <span
          className={cn(
            'font-semibold tracking-[-0.02em] text-ink tabular-nums',
            detail
              ? 'text-[clamp(1.875rem,1.5rem+1.6vw,2.625rem)] leading-none'
              : 'text-[1.1875rem] leading-tight sm:text-[1.375rem]',
          )}
        >
          {formatPrice(price.list)}
        </span>
        {detail && price.offPercent > 0 && (
          <span className="text-lg font-semibold text-success">{price.offPercent}% OFF</span>
        )}
      </p>
      {price.installments > 1 && (
        <p
          className={cn(
            'font-normal text-ink',
            detail ? 'text-base' : 'text-xs leading-snug sm:text-[0.8125rem]',
          )}
        >
          {price.installments} cuotas sin interés de{' '}
          <span className="font-semibold whitespace-nowrap">
            {formatPrice(price.installmentAmount)}
          </span>
        </p>
      )}
      {price.transfer < price.list && (
        <p
          className={cn(
            'font-semibold text-success',
            detail ? 'text-lg' : 'text-xs leading-snug sm:text-[0.8125rem]',
          )}
        >
          {formatPrice(price.transfer)}{' '}
          <span className="font-normal">con transferencia{detail ? ' o efectivo' : ''}</span>
        </p>
      )}
    </div>
  )
}

/** Carteles sobre la foto: oferta, 2x1, sin stock, destacado. */
export function ProductBadges({ product }: { product: ShopProduct }) {
  const out = product.availability === 'out_of_stock'
  const off = product.price.offPercent
  const badge = 'px-2 py-1 text-[0.6875rem] leading-none font-semibold text-white'
  if (!out && !off && !product.promo && !product.featured) return null
  return (
    <span className="pointer-events-none absolute top-0 left-0 z-[1] flex flex-col items-start gap-1 p-2">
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
