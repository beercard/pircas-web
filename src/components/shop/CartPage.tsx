'use client'

import { Lock, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { buttonVariants } from '@/components/ui/button-variants'
import { trackEcommerce } from '@/lib/analytics/track'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/lib/routes'
import type { ShopConfig } from '@/lib/shop/config'
import { cashLabel, formatPrice, orderTotals } from '@/lib/shop/pricing'

import {
  cart,
  cartPricedLines,
  toCartItems,
  toEcommerceItem,
  useCart,
  type CartLine,
} from './cart-store'
import { CartLines } from './CartLines'
import { FreeShippingBar } from './FreeShippingBar'
import { TotalsList } from './OrderSummary'

/** Vuelve a leer precios y disponibilidad del servidor (el carrito guarda una copia local). */
export function useCartSync(lines: CartLine[], ready: boolean): { refresh: () => Promise<void> } {
  const latest = useRef(lines)
  useEffect(() => {
    latest.current = lines
  })
  const [refresh] = useState(() => async () => {
    const sent = latest.current
    if (!sent.length) return
    try {
      const res = await fetch('/api/shop/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toCartItems(sent)),
      })
      const data = res.ok ? await res.json() : null
      if (Array.isArray(data?.lines))
        cart.sync(
          data.lines,
          sent.map((l) => l.key),
        )
    } catch {
      // Sin conexión: se sigue con la copia local; el servidor valida al confirmar.
    }
  })
  useEffect(() => {
    if (ready) void refresh()
  }, [ready, refresh])
  return { refresh }
}

export function EmptyCart() {
  return (
    <div className="flex flex-col items-center gap-5 border border-line bg-white px-6 py-16 text-center">
      <ShoppingCart aria-hidden="true" className="size-11 text-muted" strokeWidth={1.2} />
      <p className="text-lg">Tu carrito está vacío</p>
      <p className="max-w-[40ch] text-sm font-normal text-muted">
        Sumá productos desde la tienda y volvé acá para terminar tu compra.
      </p>
      <Link href={ROUTES.shop} className={buttonVariants({ variant: 'primary' })}>
        Ver productos
      </Link>
    </div>
  )
}

export function CartPage({ config }: { config: ShopConfig }) {
  const { lines, ready, count } = useCart()
  useCartSync(lines, ready)
  const viewed = useRef(false)

  useEffect(() => {
    if (!ready || viewed.current || !lines.length) return
    viewed.current = true
    trackEcommerce('view_cart', lines.map(toEcommerceItem))
  }, [ready, lines])

  if (!ready) return <div className="h-64 animate-pulse bg-stone" aria-hidden="true" />
  if (!lines.length) return <EmptyCart />

  const priced = cartPricedLines(lines)
  const list = orderTotals(priced, 'mercadopago')
  // Precio con el descuento en efectivo (y por transferencia si la tienda lo habilita).
  const cash = orderTotals(priced, 'cash')
  const blocked = lines.some((l) => l.issue)
  const cta = (
    <Link
      href={ROUTES.checkout}
      aria-disabled={blocked || undefined}
      tabIndex={blocked ? -1 : undefined}
      className={cn(
        buttonVariants({ variant: 'primary' }),
        'justify-center',
        blocked && 'pointer-events-none opacity-40',
      )}
    >
      Continuar compra
    </Link>
  )

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-8">
      <div className="flex flex-col border border-line bg-white px-4 sm:px-6">
        <FreeShippingBar
          methods={config.shipping}
          subtotal={list.subtotal}
          className="border-b border-line py-4"
        />
        <CartLines lines={lines} />
      </div>
      <aside className="flex flex-col gap-5 border border-line bg-white p-5 sm:p-6 lg:sticky lg:top-[calc(var(--spacing-header)+1.5rem)]">
        <h2 className="text-lg">Resumen</h2>
        <TotalsList totals={list} method="mercadopago" shippingLabel={null} />
        <ul className="flex flex-col gap-1.5 border-t border-line pt-4 text-sm font-normal">
          {list.installments > 1 && (
            <li>
              <span className="font-semibold">{list.installments} cuotas sin interés</span> de{' '}
              {formatPrice(list.installmentAmount)}
            </li>
          )}
          {cash.total < list.total && (
            <li className="text-success">
              <span className="font-semibold">{formatPrice(cash.total)}</span> pagando{' '}
              {cashLabel(lines[0].unit)}
            </li>
          )}
        </ul>
        {blocked && (
          <p role="alert" className="text-sm font-semibold text-danger">
            Revisá los productos marcados antes de continuar.
          </p>
        )}
        {cta}
        <p className="flex items-center justify-center gap-1.5 text-xs font-normal text-muted">
          <Lock aria-hidden="true" className="size-3.5" /> Compra segura
        </p>
        <Link
          href={ROUTES.shop}
          className="text-center text-sm font-normal text-muted underline underline-offset-4 hover:text-brand"
        >
          Seguir comprando
        </Link>
      </aside>
      {/* Celular: total y botón siempre a mano. */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-line bg-white px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[0.6875rem] font-normal text-muted">
            Total ({count} {count === 1 ? 'producto' : 'productos'})
          </span>
          <span className="text-lg leading-tight font-semibold tabular-nums">
            {formatPrice(list.total)}
          </span>
        </span>
        {cta}
      </div>
      <span aria-hidden="true" className="h-16 lg:hidden" />
    </div>
  )
}
