'use client'

import { ChevronDown, Lock } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'

import { TextAreaField, TextField } from '@/components/forms/fields'
import { Turnstile } from '@/components/forms/Turnstile'
import { buttonVariants } from '@/components/ui/button-variants'
import { track, trackEcommerce } from '@/lib/analytics/track'
import { cn } from '@/lib/cn'
import { fieldErrors } from '@/lib/forms/schemas'
import { ROUTES } from '@/lib/routes'
import type { ShopConfig } from '@/lib/shop/config'
import {
  formatPrice,
  orderTotals,
  shippingQuote,
  type CouponEffect,
  type PaymentMethod,
} from '@/lib/shop/pricing'
import { checkoutSchema } from '@/lib/shop/schema'
import { getAttribution } from '@/lib/utm'

import { cart, cartPricedLines, toCartItems, toEcommerceItem, useCart } from './cart-store'
import { CartLines } from './CartLines'
import { EmptyCart, useCartSync } from './CartPage'
import { FreeShippingBar } from './FreeShippingBar'
import { TotalsList } from './OrderSummary'

type Values = {
  fullName: string
  email: string
  phone: string
  document: string
  address: string
  city: string
  province: string
  zip: string
  notes: string
  website: string
}

const EMPTY: Values = {
  fullName: '',
  email: '',
  phone: '',
  document: '',
  address: '',
  city: '',
  province: 'Santa Fe',
  zip: '',
  notes: '',
  website: '',
}

/** Borrador de los datos, solo en esta pestaña: si se recarga, no hay que escribir de nuevo. */
const DRAFT_KEY = 'pircas-checkout-draft'

function loadDraft(): Values {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY)
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Values>), website: '' } : EMPTY
  } catch {
    return EMPTY
  }
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 border border-line bg-white p-4 sm:p-7">
      <h2 className="flex items-center gap-3.5 text-lg tracking-[-0.01em] sm:text-xl">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-door bg-ink pr-1 text-sm font-semibold text-white"
        >
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Choice({
  name,
  value,
  checked,
  onChange,
  title,
  hint,
  aside,
  disabled,
}: {
  name: string
  value: string
  checked: boolean
  onChange: () => void
  title: string
  hint?: ReactNode
  aside?: string
  disabled?: boolean
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 border p-3.5 has-focus-visible:outline-2 has-focus-visible:outline-brand sm:p-4',
        checked
          ? 'border-brand bg-brand-tint/50 shadow-[inset_0_0_0_1px_var(--color-brand)]'
          : 'border-line-strong hover:border-ink/50',
        disabled && 'cursor-not-allowed opacity-45',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="mt-1 size-4 shrink-0 accent-brand"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[0.9375rem] font-semibold">{title}</span>
        {hint && <span className="text-[0.8125rem] font-normal text-muted">{hint}</span>}
      </span>
      {aside && (
        <span className="shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums">
          {aside}
        </span>
      )}
    </label>
  )
}

/** Checkout en una página, sin registro: datos, entrega, pago y resumen siempre a la vista. */
export function CheckoutForm({
  config,
  turnstileSiteKey,
}: {
  config: ShopConfig
  turnstileSiteKey: string | null
}) {
  const { lines, ready, count } = useCart()
  const { refresh } = useCartSync(lines, ready)

  const [values, setValues] = useState<Values>(EMPTY)
  const [shippingCode, setShippingCode] = useState(config.shipping[0]?.code ?? '')
  const [method, setMethod] = useState<PaymentMethod>(config.payments[0]?.method ?? 'transfer')
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<{ code: string; effect: CouponEffect } | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [checkingCoupon, setCheckingCoupon] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [token, setToken] = useState<string | undefined>()
  const [resetSignal, setResetSignal] = useState(0)
  const started = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    // Después de hidratar: el servidor no conoce el borrador del navegador.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(loadDraft())
  }, [])

  useEffect(() => {
    if (!ready || started.current || !lines.length) return
    started.current = true
    trackEcommerce('begin_checkout', lines.map(toEcommerceItem))
  }, [ready, lines])

  if (!ready || done)
    return (
      <div
        className="flex h-64 items-center justify-center bg-stone text-sm font-normal text-muted"
        role="status"
      >
        {done ? 'Registrando tu pedido…' : ''}
      </div>
    )
  if (!lines.length) return <EmptyCart />

  const shipping = config.shipping.find((m) => m.code === shippingCode) ?? config.shipping[0]
  const delivery = shipping?.type === 'delivery'
  // El efectivo es solo para retiro: si se elige envío, se pasa al primer medio disponible.
  const payMethod: PaymentMethod =
    method === 'cash' && delivery
      ? (config.payments.find((p) => p.method !== 'cash')?.method ?? 'transfer')
      : method
  const priced = cartPricedLines(lines)
  const totalsFor = (m: PaymentMethod) => {
    const goods = orderTotals(priced, m)
    const q =
      shipping && coupon?.effect.type !== 'shipping'
        ? shippingQuote(shipping, goods.subtotal)
        : { cost: 0, quoteLater: false }
    return { totals: orderTotals(priced, m, q, coupon?.effect ?? null), quote: q, goods }
  }
  const { totals, quote, goods } = totalsFor(payMethod)
  const listTotal = totalsFor('mercadopago').totals.total
  const blocked = lines.some((l) => l.issue)

  const set = (key: keyof Values) => (e: { target: { value: string } }) => {
    const value = e.target.value
    setValues((v) => {
      const next = { ...v, [key]: value }
      try {
        window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next))
      } catch {
        // Sin almacenamiento: solo se pierde el borrador al recargar.
      }
      return next
    })
    setErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev))
  }
  const focusFirstError = (fields: Record<string, string>) => {
    const first = Object.keys(fields)[0]
    const el = first ? formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`) : null
    el?.focus()
    el?.scrollIntoView({ block: 'center' })
  }

  async function applyCoupon() {
    if (checkingCoupon || !couponInput.trim()) return
    setCheckingCoupon(true)
    setCouponError(null)
    try {
      const res = await fetch('/api/shop/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponInput,
          items: toCartItems(lines),
          paymentMethod: payMethod,
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (res.ok && body.effect) {
        setCoupon({ code: body.code, effect: body.effect })
        setCouponInput('')
      } else setCouponError(body.error || 'No pudimos validar el cupón.')
    } catch {
      setCouponError('Sin conexión. Probá de nuevo.')
    } finally {
      setCheckingCoupon(false)
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (sending || blocked) return
    setFormError(null)
    const data = {
      items: toCartItems(lines),
      ...values,
      shippingCode: shipping?.code ?? '',
      paymentMethod: payMethod,
      coupon: coupon?.code ?? '',
      expectedTotal: totals.total,
      turnstileToken: token,
      attribution: getAttribution(),
    }
    const parsed = checkoutSchema.safeParse(data)
    const local: Record<string, string> = parsed.success ? {} : fieldErrors(parsed.error)
    if (delivery) {
      if (!values.address.trim()) local.address = 'Ingresá la dirección de entrega.'
      if (!values.city.trim()) local.city = 'Ingresá la localidad.'
    }
    if (Object.keys(local).length) {
      setErrors(local)
      setFormError('Revisá los datos marcados.')
      track('checkout_error', { error_reason: `validacion_${Object.keys(local)[0]}` })
      focusFirstError(local)
      return
    }
    setSending(true)
    const items = lines.map(toEcommerceItem)
    trackEcommerce('add_shipping_info', items, {
      value: totals.total,
      shipping_tier: shipping?.label,
    })
    trackEcommerce('add_payment_info', items, { value: totals.total, payment_type: payMethod })
    try {
      const res = await fetch('/api/shop/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        url?: string
        paymentUrl?: string | null
        error?: string
        fields?: Record<string, string>
      }
      if (res.ok && body.ok && body.url) {
        setDone(true)
        cart.clear()
        try {
          window.sessionStorage.removeItem(DRAFT_KEY)
        } catch {
          // Sin almacenamiento no hay borrador que borrar.
        }
        // Mercado Pago online: se paga ahora y vuelve a la página del pedido.
        window.location.assign(body.paymentUrl || body.url)
        return
      }
      setErrors(body.fields ?? {})
      if (body.fields?.coupon) {
        setCoupon(null)
        setCouponError(body.fields.coupon)
      }
      setFormError(body.error || 'No pudimos registrar tu pedido. Intentá de nuevo.')
      track('checkout_error', { error_reason: `http_${res.status}` })
      // Pudo cambiar un precio o la disponibilidad: se actualiza el carrito.
      await refresh()
      if (body.fields) focusFirstError(body.fields)
      setResetSignal((n) => n + 1)
    } catch {
      setFormError('Sin conexión. Revisá tu internet e intentá de nuevo.')
      track('checkout_error', { error_reason: 'red' })
    } finally {
      setSending(false)
    }
  }

  const field = (key: keyof Values) => ({
    name: key,
    value: values[key],
    onChange: set(key),
    error: errors[key] || undefined,
    variant: 'boxed' as const,
  })
  const payLabel = sending
    ? 'Enviando…'
    : payMethod === 'mercadopago' && config.mercadopagoOnline
      ? 'Pagar ahora'
      : 'Confirmar compra'
  const couponBox = coupon ? (
    <p className="flex items-center justify-between gap-3 bg-success/8 px-3.5 py-2.5 text-sm">
      <span className="font-semibold text-success">Cupón {coupon.code} aplicado</span>
      <button
        type="button"
        onClick={() => setCoupon(null)}
        className="text-sm font-normal underline underline-offset-4"
      >
        Quitar
      </button>
    </p>
  ) : (
    <details className="group text-sm">
      <summary className="cursor-pointer font-normal underline underline-offset-4">
        ¿Tenés un cupón de descuento?
      </summary>
      <div className="mt-3 flex gap-2">
        <label className="sr-only" htmlFor="coupon">
          Cupón
        </label>
        <input
          id="coupon"
          value={couponInput}
          onChange={(e) => setCouponInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            void applyCoupon()
          }}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="Código"
          className="h-12 min-w-0 flex-1 border border-line-strong bg-white px-3 text-base uppercase outline-none focus:border-brand"
        />
        <button
          type="button"
          onClick={applyCoupon}
          disabled={checkingCoupon}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'px-4')}
        >
          {checkingCoupon ? '…' : 'Aplicar'}
        </button>
      </div>
      {couponError && (
        <p role="alert" className="mt-2 text-[0.8125rem] font-normal text-danger">
          {couponError}
        </p>
      )}
    </details>
  )
  const totalsList = (
    <TotalsList
      totals={totals}
      method={payMethod}
      shippingLabel={shipping?.label ?? 'Entrega'}
      quoteLater={quote.quoteLater}
      couponCode={coupon?.code}
    />
  )

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-8"
    >
      {/* Celular: resumen plegado arriba. */}
      <details className="group border border-line bg-white lg:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 text-sm [&::-webkit-details-marker]:hidden">
          <span className="font-semibold">Ver mi compra ({count})</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 transition-transform group-open:rotate-180"
          />
          <span className="ml-auto text-base font-semibold tabular-nums">
            {formatPrice(totals.total)}
          </span>
        </summary>
        <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
          <CartLines lines={lines} method={payMethod} editable={false} compact />
          <Link href={ROUTES.cart} className="text-sm font-normal underline underline-offset-4">
            Editar carrito
          </Link>
        </div>
      </details>

      <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
        <Step n={1} title="Tus datos">
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              hint="Te enviamos el pedido y el seguimiento."
              wrapperClassName="sm:col-span-2"
              {...field('email')}
            />
            <TextField
              label="Nombre y apellido"
              autoComplete="name"
              required
              {...field('fullName')}
            />
            <TextField
              label="Celular (WhatsApp)"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              required
              placeholder="Ej: 342 5112233"
              {...field('phone')}
            />
            <TextField
              label="DNI o CUIT"
              inputMode="numeric"
              optional
              hint="Para la factura."
              {...field('document')}
            />
          </div>
          {/* Honeypot: invisible para personas. */}
          <div className="hidden" aria-hidden="true">
            <label>
              Sitio web
              <input
                tabIndex={-1}
                autoComplete="off"
                name="website"
                value={values.website}
                onChange={set('website')}
              />
            </label>
          </div>
        </Step>

        <Step n={2} title="Entrega">
          <FreeShippingBar methods={config.shipping} subtotal={goods.subtotal} />
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Forma de entrega</legend>
            {config.shipping.map((m) => {
              const q = shippingQuote(m, goods.subtotal)
              return (
                <Choice
                  key={m.code}
                  name="shippingCode"
                  value={m.code}
                  checked={shipping?.code === m.code}
                  onChange={() => setShippingCode(m.code)}
                  title={m.label}
                  hint={m.description}
                  aside={q.quoteLater ? 'A coordinar' : q.cost ? formatPrice(q.cost) : 'Gratis'}
                />
              )
            })}
          </fieldset>
          {delivery && (
            <div className="grid gap-4 sm:grid-cols-6 sm:gap-5">
              <TextField
                label="Dirección"
                autoComplete="street-address"
                required
                wrapperClassName="sm:col-span-6"
                placeholder="Calle, número, piso"
                {...field('address')}
              />
              <TextField
                label="Localidad"
                autoComplete="address-level2"
                required
                wrapperClassName="sm:col-span-2"
                {...field('city')}
              />
              <TextField
                label="Provincia"
                autoComplete="address-level1"
                wrapperClassName="sm:col-span-2"
                {...field('province')}
              />
              <TextField
                label="Código postal"
                autoComplete="postal-code"
                inputMode="numeric"
                optional
                wrapperClassName="sm:col-span-2"
                {...field('zip')}
              />
            </div>
          )}
        </Step>

        <Step n={3} title="Pago">
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">Medio de pago</legend>
            {config.payments.map((p) => {
              const t = totalsFor(p.method).totals
              const disabled = p.method === 'cash' && delivery
              const saving = listTotal - t.total
              return (
                <Choice
                  key={p.method}
                  name="paymentMethod"
                  value={p.method}
                  checked={payMethod === p.method}
                  onChange={() => setMethod(p.method)}
                  title={p.label}
                  hint={
                    disabled ? (
                      'Disponible solo para retiro en el taller.'
                    ) : p.method === 'mercadopago' ? (
                      <>
                        {t.installments > 1 && (
                          <span className="font-semibold text-ink">
                            {t.installments} cuotas sin interés de{' '}
                            {formatPrice(t.installmentAmount)}.{' '}
                          </span>
                        )}
                        {p.hint}
                      </>
                    ) : (
                      <>
                        {saving > 0 && (
                          <span className="font-semibold text-success">
                            Ahorrás {formatPrice(saving)}.{' '}
                          </span>
                        )}
                        {p.hint}
                      </>
                    )
                  }
                  aside={formatPrice(t.total)}
                  disabled={disabled}
                />
              )
            })}
          </fieldset>
          {errors.paymentMethod && (
            <p role="alert" className="text-[0.8125rem] font-normal text-danger">
              {errors.paymentMethod}
            </p>
          )}
          <TextAreaField
            label="Comentarios"
            optional
            rows={2}
            placeholder="Horarios de entrega, aclaraciones…"
            {...field('notes')}
          />
        </Step>
      </div>

      <aside className="flex min-w-0 flex-col gap-5 border border-line bg-white p-4 sm:p-6 lg:sticky lg:top-[calc(var(--spacing-header)+1.5rem)]">
        <div className="hidden items-baseline justify-between gap-4 lg:flex">
          <h2 className="text-lg">Tu compra</h2>
          <Link
            href={ROUTES.cart}
            className="text-sm font-normal text-muted underline underline-offset-4 hover:text-brand"
          >
            Editar
          </Link>
        </div>
        <div className="-my-2 hidden max-h-[17rem] overflow-y-auto overscroll-contain lg:block">
          <CartLines lines={lines} method={payMethod} editable={false} compact />
        </div>
        {couponBox}
        {totalsList}
        <Turnstile siteKey={turnstileSiteKey} onToken={setToken} resetSignal={resetSignal} />
        {(formError || blocked) && (
          <p
            role="alert"
            className="border-l-2 border-danger bg-danger/5 px-3.5 py-3 text-sm font-normal text-danger"
          >
            {formError || 'Hay productos sin stock. Editá tu carrito para continuar.'}
          </p>
        )}
        <button
          type="submit"
          disabled={sending || blocked}
          className={cn(
            buttonVariants({ variant: 'primary', size: 'lg' }),
            'w-full justify-center',
          )}
        >
          {payLabel} · {formatPrice(totals.total)}
        </button>
        <p className="flex items-start gap-2 text-xs leading-relaxed font-normal text-muted">
          <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {payMethod === 'transfer'
            ? 'Al confirmar te mostramos los datos para transferir.'
            : payMethod === 'mercadopago'
              ? config.mercadopagoOnline
                ? 'Te llevamos a Mercado Pago para pagar de forma segura.'
                : 'Al confirmar te enviamos el link de pago de Mercado Pago.'
              : 'Pagás al retirar. Te avisamos cuando esté listo.'}
        </p>
      </aside>
    </form>
  )
}
