import { formatPrice, type OrderTotals, type PaymentMethod } from '@/lib/shop/pricing'

/** Resumen de totales (carrito y checkout). */
export function TotalsList({
  totals,
  method,
  shippingLabel,
  quoteLater,
  couponCode,
}: {
  totals: OrderTotals
  method: PaymentMethod
  /** null = todavía no se eligió la entrega. */
  shippingLabel: string | null
  quoteLater?: boolean
  couponCode?: string | null
}) {
  const row = 'flex items-baseline justify-between gap-4'
  const saved = totals.discount + totals.promoDiscount + totals.couponDiscount
  return (
    <dl className="flex flex-col gap-2.5 text-sm">
      <div className={row}>
        <dt className="font-normal text-muted">
          {totals.itemsCount === 1 ? '1 producto' : `${totals.itemsCount} productos`}
        </dt>
        <dd className="tabular-nums">{formatPrice(totals.list)}</dd>
      </div>
      {totals.discount > 0 && (
        <div className={`${row} text-success`}>
          <dt className="font-normal">
            {method === 'transfer' ? 'Descuento por transferencia' : 'Descuento en efectivo'}
          </dt>
          <dd className="whitespace-nowrap tabular-nums">− {formatPrice(totals.discount)}</dd>
        </div>
      )}
      {totals.promos.map((p) => (
        <div key={p.id} className={`${row} text-success`}>
          <dt className="font-normal">Promo {p.label}</dt>
          <dd className="whitespace-nowrap tabular-nums">− {formatPrice(p.amount)}</dd>
        </div>
      ))}
      {couponCode && (
        <div className={`${row} text-success`}>
          <dt className="font-normal">Cupón {couponCode}</dt>
          <dd className="whitespace-nowrap tabular-nums">
            {totals.couponDiscount > 0 ? `− ${formatPrice(totals.couponDiscount)}` : 'Envío gratis'}
          </dd>
        </div>
      )}
      <div className={row}>
        <dt className="font-normal text-muted">{shippingLabel ?? 'Entrega'}</dt>
        <dd className="text-right tabular-nums">
          {shippingLabel === null
            ? 'Se calcula al finalizar'
            : quoteLater
              ? 'A coordinar'
              : totals.shipping
                ? formatPrice(totals.shipping)
                : 'Gratis'}
        </dd>
      </div>
      <div className={`${row} mt-1.5 border-t border-line pt-4`}>
        <dt className="text-base font-semibold">Total</dt>
        <dd className="text-right">
          <span className="block text-2xl font-semibold tracking-[-0.02em] tabular-nums">
            {formatPrice(totals.total)}
          </span>
          {saved > 0 && (
            <span className="block text-xs font-semibold text-success">
              Ahorrás {formatPrice(saved)}
            </span>
          )}
        </dd>
      </div>
    </dl>
  )
}
