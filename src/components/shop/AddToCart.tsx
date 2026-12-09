'use client'

import { Check, Clock, Minus, Plus, ShieldCheck, ShoppingCart, Store, Truck } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { TrackedAnchor } from '@/components/analytics/TrackedAnchor'
import { MEASURE_EVENT } from '@/components/catalog/ProductGallery'
import { buttonVariants } from '@/components/ui/button-variants'
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon'
import { trackEcommerce } from '@/lib/analytics/track'
import { cn } from '@/lib/cn'
import { pathFor, ROUTES } from '@/lib/routes'
import { selectionPrice, type ShopProduct } from '@/lib/shop/selection'
import { AVAILABILITY, variantText, type AccessoryValue } from '@/lib/shop/options'
import { formatPrice, orderTotals, unitsToPromo } from '@/lib/shop/pricing'
import { measureRatio } from '@/lib/shop/ratio'
import { MAX_QTY } from '@/lib/shop/schema'
import { colorsFor, measuresOf, optionsFor, resolveVariant } from '@/lib/shop/variants'

import { cart, toEcommerceItem } from './cart-store'
import { PriceBlock } from './Price'
import { useShopLabels } from './ShopLabels'

/** Botón de las tarjetas: agrega directo, o lleva a la ficha si hay que elegir algo. */
export function QuickAddButton({ product }: { product: ShopProduct }) {
  const [added, setAdded] = useState(false)
  const labels = useShopLabels()
  const className = cn(
    buttonVariants({ variant: added ? 'dark' : 'primary', size: 'sm' }),
    'relative z-[2] min-h-10 w-full justify-center gap-1.5 px-2 text-xs tracking-normal normal-case sm:min-h-11 sm:text-[0.8125rem]',
  )
  if (product.availability === 'out_of_stock' || product.needsChoice)
    return (
      <Link
        href={pathFor('products', product.slug)}
        className={className}
        aria-label={`${product.availability === 'out_of_stock' ? labels.card : labels.choose}: ${product.name}`}
      >
        {product.availability === 'out_of_stock' ? labels.card : labels.choose}
      </Link>
    )
  return (
    <button
      type="button"
      aria-label={`${labels.add}: ${product.name}`}
      onClick={() => {
        cart.add(product, {
          // Color informativo: solo se anota si el producto tiene uno solo.
          color: product.colors.length === 1 ? product.colors[0].value : null,
          accessories: [],
          measure: null,
          option: null,
          choices: product.choices.map((c) => c.values[0]),
          unit: product.price,
        })
        setAdded(true)
        setTimeout(() => setAdded(false), 1600)
      }}
      className={className}
    >
      {added ? (
        <Check aria-hidden="true" className="size-3.5 sm:size-4" />
      ) : (
        <ShoppingCart aria-hidden="true" className="size-3.5 sm:size-4" />
      )}
      {added ? 'Agregado' : 'Agregar'}
    </button>
  )
}

export function QuantityStepper({
  value,
  onChange,
  max = MAX_QTY,
  label = 'Cantidad',
  small,
}: {
  value: number
  onChange: (n: number) => void
  max?: number
  label?: string
  small?: boolean
}) {
  const btn = cn(
    'flex items-center justify-center hover:text-brand disabled:opacity-30',
    small ? 'size-9' : 'size-12',
  )
  return (
    <div
      className="inline-flex items-center border border-line-strong bg-white"
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className={btn}
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Restar una unidad"
      >
        <Minus aria-hidden="true" className="size-4" />
      </button>
      <span
        aria-live="polite"
        className={cn('text-center text-sm font-medium tabular-nums', small ? 'w-8' : 'w-10')}
      >
        {value}
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Sumar una unidad"
      >
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  )
}

const legend = 'mb-2 text-sm font-normal text-muted'
const chip = (active: boolean, soldOut = false) =>
  cn(
    'flex min-h-11 cursor-pointer items-center justify-center gap-2 border px-2.5 text-center text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-brand',
    active
      ? 'border-brand bg-brand-tint shadow-[inset_0_0_0_1px_var(--color-brand)]'
      : 'border-line-strong bg-white hover:border-ink/50',
    soldOut && 'text-muted line-through',
  )

/** Chips de una sola elección (medida, color, opción con precio, giro, vidrio…). */
function ChipGroup({
  label,
  name,
  values,
  value,
  onChange,
  grid,
}: {
  label: string
  name: string
  values: readonly { value: string; label: string; hex?: string; soldOut?: boolean }[]
  value: string | null
  onChange: (v: string) => void
  grid?: boolean
}) {
  if (!values.length) return null
  return (
    <fieldset>
      <legend className={legend}>
        {label}:{' '}
        <span className="font-semibold text-ink">
          {values.find((v) => v.value === value)?.label ?? value}
        </span>
      </legend>
      <div className={grid ? 'grid grid-cols-3 gap-1.5 sm:grid-cols-4' : 'flex flex-wrap gap-1.5'}>
        {values.map((v) => (
          <label key={v.value} className={chip(value === v.value, v.soldOut)}>
            <input
              type="radio"
              name={name}
              value={v.value}
              checked={value === v.value}
              onChange={() => onChange(v.value)}
              className="sr-only"
            />
            {v.hex && (
              <span
                aria-hidden="true"
                className="size-5 rounded-full border border-ink/25"
                style={{ backgroundColor: v.hex }}
              />
            )}
            {v.label}
            {v.soldOut && <span className="sr-only">(sin stock)</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Caja de compra de la ficha: precio, medida, color, opciones, accesorios, cantidad y compra. */
export function BuyBox({
  product,
  whatsappNumber,
  shippingNote,
  pickupNote,
}: {
  product: ShopProduct
  whatsappNumber: string | null
  shippingNote: string | null
  pickupNote: string | null
}) {
  const router = useRouter()
  const labels = useShopLabels()
  const rows = product.variants ?? []
  const measures = measuresOf(rows)
  // Link con la medida elegida (?medida=…&opcion=…, ej. desde Google Shopping): la ficha abre
  // con esa combinación y su precio.
  const params = useSearchParams()
  const linked = rows.find(
    (r) =>
      r.measure === params.get('medida') &&
      (!params.get('opcion') || r.option === params.get('opcion')),
  )
  const first = linked ?? rows.find((r) => !r.soldOut) ?? rows[0]
  const [wanted, setWanted] = useState<{
    measure: string | null
    color: string | null
    option: string | null
  }>({
    measure: first?.measure ?? null,
    // Sin filas por color, el color es informativo: solo se anota si hay uno solo.
    color: first?.color ?? (product.colors.length === 1 ? product.colors[0].value : null),
    option: first?.option ?? null,
  })
  const [choices, setChoices] = useState(() => product.choices.map((g) => g.values[0]))
  const [accessories, setAccessories] = useState<AccessoryValue[]>([])
  const [quantity, setQuantity] = useState(1)

  // Lo elegido se ajusta a una combinación que existe (cada medida puede tener otros colores).
  const variant = rows.length ? resolveVariant(rows, wanted) : null
  const measure = variant?.measure ?? null
  const color = variant ? (variant.color ?? wanted.color) : wanted.color
  const option = variant?.option ?? null
  // Los colores son informativos: solo se elige color si el precio cambia según el color
  // (filas de "Medidas y precios" con color).
  const colorsHere = measure ? colorsFor(rows, measure) : []
  const colors = colorsHere.length
    ? product.colors.filter((c) => colorsHere.includes(c.value))
    : product.colors
  const pickColor = colorsHere.length > 1
  const optionsHere = measure ? optionsFor(rows, measure, color) : []
  const unit = selectionPrice(product, variant, accessories)
  const soldOut = product.availability === 'out_of_stock' || Boolean(variant?.soldOut)
  const measureSoldOut = (m: string) =>
    rows.filter((r) => r.measure === m).every((r) => r.soldOut === true)
  const totals = orderTotals(
    [{ productId: product.id, unit, quantity, promo: product.promo }],
    'mercadopago',
  )
  const missing = product.promo ? unitsToPromo(product.promo, quantity) : 0

  useEffect(() => {
    trackEcommerce('view_item', [
      toEcommerceItem({ product, unit: product.price, quantity: 1, measure: null }),
    ])
  }, [product])

  const pickMeasure = (value: string) => {
    setWanted((w) => ({ ...w, measure: value }))
    // La galería muestra la foto que más se parece a esta medida.
    const ratio = measureRatio(value)
    if (ratio) window.dispatchEvent(new CustomEvent(MEASURE_EVENT, { detail: ratio }))
  }
  const add = (open = true) =>
    cart.add(product, { color, accessories, measure, option, choices, unit }, quantity, { open })
  const buyNow = () => {
    add(false)
    router.push(ROUTES.checkout)
  }

  const selectionText = variantText(color, accessories, measure ?? product.measure, option, choices)
  const waHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hola PIRCAS, necesito "${product.name}" en una medida especial.\nMedida (ancho × alto): \n${color ? `Color: ${colors.find((c) => c.value === color)?.label ?? color}\n` : ''}${pathFor('products', product.slug)}`,
      )}`
    : null
  // Cada medida puede tener su disponibilidad (ej: la 0,80 en stock y la 0,90 a pedido).
  const availability = variant?.availability ?? product.availability
  const status = AVAILABILITY.find((a) => a.value === availability)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <PriceBlock price={unit} />
        {product.promo && (
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-l-2 border-success bg-success/8 px-3.5 py-2.5 text-sm">
            <span className="font-semibold text-success">{product.promo.label}</span>
            <span className="font-normal">
              {totals.promoDiscount > 0
                ? `Ahorrás ${formatPrice(totals.promoDiscount)}${missing ? `. Sumá ${missing} más y ahorrá de nuevo.` : '.'}`
                : `Sumá ${missing} ${missing === 1 ? 'unidad' : 'unidades'} más para aprovecharla.`}
            </span>
          </p>
        )}
      </div>

      {measures.length > 1 &&
        (measures.length <= 16 ? (
          <ChipGroup
            label="Medida en metros (ancho × alto)"
            name="measure"
            grid
            values={measures.map((m) => ({
              value: m,
              // La unidad ya está en el título: en el chip se lee mejor sin la "m".
              label: m.replace(/\s*m$/i, ''),
              soldOut: measureSoldOut(m),
            }))}
            value={measure}
            onChange={pickMeasure}
          />
        ) : (
          <div>
            <label htmlFor="buy-measure" className={cn(legend, 'block')}>
              Medida (ancho × alto)
            </label>
            <select
              id="buy-measure"
              value={measure ?? ''}
              onChange={(e) => pickMeasure(e.target.value)}
              className="h-12 w-full border border-line-strong bg-white px-3 text-base font-medium outline-none focus:border-brand"
            >
              {measures.map((m) => (
                <option key={m} value={m}>
                  {m}
                  {measureSoldOut(m) ? ' (sin stock)' : ''}
                </option>
              ))}
            </select>
          </div>
        ))}
      {product.measure && (
        <p className="text-sm font-normal text-muted">
          Medida: <span className="font-semibold text-ink">{product.measure}</span>
        </p>
      )}
      {pickColor ? (
        <ChipGroup
          label="Color"
          name="color"
          values={colors.map((c) => ({ ...c, soldOut: false }))}
          value={color}
          onChange={(c) => setWanted((w) => ({ ...w, color: c }))}
        />
      ) : (
        colors.length > 0 && (
          <p className="text-sm font-normal text-muted">
            {colors.length === 1 ? 'Color' : 'Colores'}:{' '}
            <span className="font-semibold text-ink">{colors.map((c) => c.label).join(', ')}</span>
          </p>
        )
      )}
      <ChipGroup
        label={product.optionLabel ?? 'Opción'}
        name="option"
        values={optionsHere.map((o) => ({ value: o, label: o }))}
        value={option}
        onChange={(o) => setWanted((w) => ({ ...w, option: o }))}
      />
      {product.choices.map((g, i) => (
        <ChipGroup
          key={g.label}
          label={g.label}
          name={`choice-${i}`}
          values={g.values.map((v) => ({ value: v, label: v }))}
          value={choices[i] ?? null}
          onChange={(v) => setChoices((c) => c.map((x, k) => (k === i ? v : x)))}
        />
      ))}
      {product.accessories.length > 0 && (
        <fieldset>
          <legend className={legend}>Agregá accesorios (opcional)</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {product.accessories.map((a) => {
              const on = accessories.includes(a.value)
              const extra =
                selectionPrice(product, variant, [a.value]).list -
                selectionPrice(product, variant, []).list
              return (
                <label key={a.value} className={cn(chip(on), 'justify-between')}>
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        setAccessories(
                          on ? accessories.filter((v) => v !== a.value) : [...accessories, a.value],
                        )
                      }
                      className="size-4 accent-brand"
                    />
                    Agregar {a.label.toLowerCase()}
                  </span>
                  <span className="text-[0.8125rem] font-normal whitespace-nowrap text-muted">
                    + {formatPrice(extra)}
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}

      <div className="flex items-center gap-4">
        <span className="text-sm font-normal text-muted">Cantidad</span>
        <QuantityStepper value={quantity} onChange={setQuantity} />
        {quantity > 1 && (
          <span className="text-sm font-normal text-muted">
            Total{' '}
            <span className="font-semibold text-ink tabular-nums">{formatPrice(totals.total)}</span>
          </span>
        )}
      </div>

      {soldOut ? (
        <p role="status" className="bg-stone px-4 py-3.5 text-sm font-medium">
          Sin stock por el momento. Elegí otra medida o consultanos por WhatsApp.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col xl:flex-row">
          <button
            type="button"
            onClick={buyNow}
            className={cn(buttonVariants({ variant: 'primary' }), 'flex-1 justify-center')}
          >
            {labels.now}
          </button>
          <button
            type="button"
            onClick={() => add()}
            className={cn(buttonVariants({ variant: 'outline' }), 'flex-1 justify-center gap-2.5')}
          >
            <ShoppingCart aria-hidden="true" className="size-4" />
            {labels.add}
          </button>
        </div>
      )}

      <ul className="flex flex-col gap-2.5 text-sm font-normal">
        {status && availability !== 'available' && !soldOut && (
          <li
            className={cn(
              'flex gap-2.5 font-semibold',
              availability === 'in_stock' ? 'text-success' : 'text-ink',
            )}
          >
            {availability === 'in_stock' ? (
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            ) : (
              <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
            )}
            {status.label}
          </li>
        )}
        {(shippingNote || product.deliveryTime) && (
          <li className="flex gap-2.5">
            <Truck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              {shippingNote}
              {product.deliveryTime && (
                <>
                  {' '}
                  Entrega: <span className="font-semibold">{product.deliveryTime}</span>.
                </>
              )}
            </span>
          </li>
        )}
        {pickupNote && (
          <li className="flex gap-2.5">
            <Store aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
            {pickupNote}
          </li>
        )}
        <li className="flex gap-2.5">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
          Compra directa al fabricante, con seguimiento de tu pedido.
        </li>
      </ul>

      {waHref && (
        <TrackedAnchor
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          event="whatsapp_click"
          params={{ location: 'custom_measure', product: product.name }}
          className="flex items-center gap-3.5 border border-line-strong bg-white px-4 py-3 hover:border-ink"
        >
          <WhatsAppIcon className="size-7 shrink-0 text-whatsapp" />
          <span className="flex flex-col text-sm">
            <span className="font-semibold">¿No encontrás tu medida?</span>
            <span className="font-normal text-muted">
              Fabricamos a medida: pedinos el precio por WhatsApp
            </span>
          </span>
        </TrackedAnchor>
      )}

      {/* Celular: barra de compra fija, con el precio de lo elegido. */}
      <div
        data-buy-bar
        className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2.5 border-t border-line bg-white px-3.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.35)] md:hidden"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-lg leading-tight font-semibold tabular-nums">
            {formatPrice(totals.total)}
          </span>
          <span className="truncate text-[0.6875rem] font-normal text-muted">
            {selectionText || `${unit.installments} cuotas sin interés`}
          </span>
        </span>
        <button
          type="button"
          disabled={soldOut}
          onClick={() => add()}
          className="flex size-12 shrink-0 items-center justify-center border border-ink disabled:opacity-30"
          aria-label={labels.add}
        >
          <ShoppingCart aria-hidden="true" className="size-5" />
        </button>
        <button
          type="button"
          disabled={soldOut}
          onClick={buyNow}
          className={cn(
            buttonVariants({ variant: 'primary', size: 'sm' }),
            'shrink-0 px-5 tracking-[0.1em]',
          )}
        >
          {soldOut ? 'Sin stock' : labels.now}
        </button>
      </div>
    </div>
  )
}
