'use client'

import { Trash2 } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder'
import { cn } from '@/lib/cn'
import { pathFor } from '@/lib/routes'
import { variantText } from '@/lib/shop/options'
import { formatPrice, unitPriceFor, unitsToPromo, type PaymentMethod } from '@/lib/shop/pricing'

import { QuantityStepper } from './AddToCart'
import { cart, type CartLine } from './cart-store'

/** Líneas del carrito (cajón lateral, página del carrito y resumen del checkout). */
export function CartLines({
  lines,
  method = 'mercadopago',
  editable = true,
  compact,
  onNavigate,
}: {
  lines: CartLine[]
  method?: PaymentMethod
  editable?: boolean
  compact?: boolean
  onNavigate?: () => void
}) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {lines.map((line) => {
        const href = pathFor('products', line.product.slug)
        const unit = unitPriceFor(line.unit, method)
        const variant = variantText(
          line.color,
          line.accessories,
          line.measure ?? line.product.measure,
          line.option,
          line.choices,
        )
        const promo = line.product.promo
        // Con "combinar productos" el cálculo depende del resto del carrito: no se sugiere acá.
        const missing =
          promo && !promo.mix
            ? unitsToPromo(
                promo,
                lines
                  .filter((l) => l.product.id === line.product.id)
                  .reduce((n, l) => n + l.quantity, 0),
              )
            : 0
        return (
          <li key={line.key} className={cn('flex gap-3.5', compact ? 'py-3.5' : 'py-4 sm:py-5')}>
            <Link
              href={href}
              onClick={onNavigate}
              className={cn(
                'relative shrink-0 overflow-hidden bg-stone',
                compact ? 'size-16' : 'size-20 sm:size-24',
              )}
              tabIndex={-1}
              aria-hidden="true"
            >
              {line.product.image ? (
                <Image
                  src={line.product.image.url}
                  alt=""
                  fill
                  sizes="96px"
                  className="object-contain object-center"
                />
              ) : (
                <ImagePlaceholder />
              )}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-start justify-between gap-3">
                <Link
                  href={href}
                  onClick={onNavigate}
                  className="text-sm leading-snug font-medium hover:text-brand sm:text-[0.9375rem]"
                >
                  {line.product.name}
                </Link>
                {editable && (
                  <button
                    type="button"
                    onClick={() => cart.remove(line.key)}
                    className="-mt-2 -mr-2 flex size-10 shrink-0 items-center justify-center text-muted hover:text-danger"
                    aria-label={`Quitar ${line.product.name} del carrito`}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                )}
              </div>
              {variant && <p className="text-xs font-normal text-muted">{variant}</p>}
              {promo && editable && (
                <p className="text-xs font-semibold text-success">
                  {promo.label}
                  {missing > 0 && (
                    <span className="font-normal">
                      {' '}
                      · Sumá {missing} más y ahorrás{' '}
                      {promo.percent < 100 ? `${promo.percent}%` : ''}
                    </span>
                  )}
                </p>
              )}
              {line.issue && (
                <p role="alert" className="text-xs font-semibold text-danger">
                  {line.issue}
                </p>
              )}
              <div className="mt-auto flex items-end justify-between gap-3 pt-1">
                {editable ? (
                  <QuantityStepper
                    small
                    value={line.quantity}
                    onChange={(n) => cart.setQuantity(line.key, n)}
                    label={`Cantidad de ${line.product.name}`}
                  />
                ) : (
                  <span className="text-sm font-normal text-muted">× {line.quantity}</span>
                )}
                <span className="text-right text-[0.9375rem] font-semibold tabular-nums">
                  {line.unit.compareAt && method === 'mercadopago' && (
                    <s className="block text-xs font-normal text-muted">
                      {formatPrice(line.unit.compareAt * line.quantity)}
                    </s>
                  )}
                  {formatPrice(unit * line.quantity)}
                </span>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
