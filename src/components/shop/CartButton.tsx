'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { Check, ShoppingCart, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { buttonVariants } from '@/components/ui/button-variants'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/lib/routes'
import { cashLabel, formatPrice, orderTotals, type ShippingMethodConfig } from '@/lib/shop/pricing'

import { cart, cartPricedLines, useCart } from './cart-store'
import { CartLines } from './CartLines'
import { FreeShippingBar } from './FreeShippingBar'

/** Contador del carrito (encabezado y barra inferior del celular). */
export function CartCount({ className }: { className?: string }) {
  const { count } = useCart()
  if (!count) return null
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[0.625rem] font-semibold text-white',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

/** Carrito del encabezado + cajón lateral que se abre al agregar un producto. */
export function CartButton({ shipping }: { shipping: ShippingMethodConfig[] }) {
  const { lines, open, count, lastAdded } = useCart()
  const pathname = usePathname()

  // Al navegar se cierra el cajón.
  useEffect(() => cart.close(), [pathname])

  const priced = cartPricedLines(lines)
  const list = orderTotals(priced, 'mercadopago')
  // Precio con el descuento en efectivo (y por transferencia si la tienda lo habilita).
  const cash = orderTotals(priced, 'cash')
  const blocked = lines.some((l) => l.issue)

  return (
    <Dialog.Root open={open} onOpenChange={(o) => (o ? cart.open() : cart.close())}>
      <Dialog.Trigger
        className="relative flex size-11 items-center justify-center gap-2 hover:text-brand lg:w-auto lg:px-2"
        aria-label={
          count ? `Carrito: ${count} ${count === 1 ? 'producto' : 'productos'}` : 'Carrito (vacío)'
        }
      >
        <span className="relative">
          <ShoppingCart aria-hidden="true" className="size-6" strokeWidth={1.7} />
          <CartCount className="-top-2 -right-2.5" />
        </span>
        <span className="hidden pl-1.5 text-sm font-medium lg:inline">Carrito</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-ink-deep/55 data-[state=closed]:animate-[fade-out_.2s_ease] data-[state=open]:animate-[fade-in_.2s_ease]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-[81] flex w-[min(100vw,27.5rem)] flex-col bg-paper text-ink shadow-float data-[state=closed]:animate-[drawer-out_.22s_ease] data-[state=open]:animate-[drawer-in_.28s_var(--ease-soft)]"
        >
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
            <Dialog.Title className="text-lg tracking-[-0.01em]">
              Tu carrito{' '}
              {count > 0 && <span className="text-sm font-normal text-muted">({count})</span>}
            </Dialog.Title>
            <Dialog.Close
              className="-mr-2 flex size-11 items-center justify-center hover:text-brand"
              aria-label="Cerrar carrito"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </header>

          {lines.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
              <ShoppingCart aria-hidden="true" className="size-10 text-muted" strokeWidth={1.2} />
              <p className="text-base font-normal text-muted">Todavía no agregaste productos.</p>
              <Link
                href={ROUTES.shop}
                className={buttonVariants({ variant: 'primary', size: 'sm' })}
              >
                Ver productos
              </Link>
            </div>
          ) : (
            <>
              {lastAdded && (
                <p
                  role="status"
                  className="flex shrink-0 items-center gap-2 bg-success px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Check aria-hidden="true" className="size-4" /> Agregado al carrito
                </p>
              )}
              <FreeShippingBar
                methods={shipping}
                subtotal={list.subtotal}
                className="shrink-0 border-b border-line bg-white px-5 py-3"
              />
              <div className="flex-1 overflow-y-auto overscroll-contain px-5">
                <CartLines lines={lines} compact onNavigate={() => cart.close()} />
              </div>
              <footer className="shrink-0 border-t border-line bg-white px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <dl className="mb-4 flex flex-col gap-1 text-sm">
                  {list.promoDiscount > 0 && (
                    <div className="flex justify-between gap-4 font-semibold text-success">
                      <dt>Promociones</dt>
                      <dd className="tabular-nums">− {formatPrice(list.promoDiscount)}</dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="font-semibold">Subtotal</dt>
                    <dd className="text-xl font-semibold tabular-nums">
                      {formatPrice(list.subtotal)}
                    </dd>
                  </div>
                  {cash.subtotal < list.subtotal && (
                    <div className="flex items-baseline justify-between gap-4 text-success">
                      <dt className="font-normal first-letter:uppercase">
                        {cashLabel(lines[0].unit)}
                      </dt>
                      <dd className="font-semibold tabular-nums">{formatPrice(cash.subtotal)}</dd>
                    </div>
                  )}
                </dl>
                <div className="flex flex-col gap-2">
                  <Link
                    href={blocked ? ROUTES.cart : ROUTES.checkout}
                    className={cn(buttonVariants({ variant: 'primary' }), 'justify-center')}
                  >
                    {blocked ? 'Revisar carrito' : 'Iniciar compra'}
                  </Link>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={ROUTES.cart}
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'min-h-11 justify-center px-2 tracking-[0.1em]',
                      )}
                    >
                      Ver carrito
                    </Link>
                    <button
                      type="button"
                      onClick={() => cart.close()}
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        'min-h-11 justify-center px-2 tracking-[0.1em]',
                      )}
                    >
                      Seguir comprando
                    </button>
                  </div>
                </div>
              </footer>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
