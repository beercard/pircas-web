import { Truck } from 'lucide-react'

import { cn } from '@/lib/cn'
import { formatPrice, freeShippingGap, type ShippingMethodConfig } from '@/lib/shop/pricing'

/** Cuánto falta para el envío gratis (solo si alguna forma de entrega lo ofrece). */
export function FreeShippingBar({
  methods,
  subtotal,
  className,
}: {
  methods: ShippingMethodConfig[]
  subtotal: number
  className?: string
}) {
  const gap = freeShippingGap(methods, subtotal)
  if (!gap) return null
  const done = gap.missing === 0
  return (
    <div className={cn('flex flex-col gap-2 text-sm font-normal', className)}>
      <p className={cn('flex items-center gap-2', done && 'font-semibold text-success')}>
        <Truck aria-hidden="true" className="size-4 shrink-0" />
        {done ? (
          '¡Tenés envío gratis!'
        ) : (
          <span>
            Te faltan <span className="font-semibold">{formatPrice(gap.missing)}</span> para el
            envío gratis
          </span>
        )}
      </p>
      <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-stone">
        <span
          className="block h-full rounded-full bg-success transition-[width] duration-300"
          style={{ width: `${Math.min(100, Math.round((subtotal / gap.goal) * 100))}%` }}
        />
      </span>
    </div>
  )
}
