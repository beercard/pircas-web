import { randomBytes, randomInt } from 'node:crypto'

import type { Payload } from 'payload'

import type { Coupon, Order, Product } from '@/payload-types'
import { SubmissionError } from '@/lib/leads/submit'
import { absoluteUrl } from '@/lib/routes'

import {
  toShopConfig,
  toShopProduct,
  withPayments,
  type FullShopSettings,
  type ShopConfig,
  type ShopProduct,
} from './config'
import { orderUrl } from './links'
import { createPreference, isMercadoPagoConnected } from './mercadopago'
import { sendOrderEmails } from './notify'
import { variantText, type AccessoryValue } from './options'
import {
  checkCoupon,
  orderTotals,
  shippingQuote,
  unitPriceFor,
  type CouponEffect,
  type OrderTotals,
  type PriceBreakdown,
} from './pricing'
import { toShopPromo } from './promotions'
import type { CartItemInput, CheckoutData } from './schema'
import { selectionPrice } from './selection'
import { resolveChoices, resolveVariant } from './variants'

/** Línea del carrito con el precio vigente. */
export type CartLineData = {
  product: ShopProduct
  color: string | null
  accessories: AccessoryValue[]
  /** Medida elegida (null en productos de medida única). */
  measure: string | null
  option: string | null
  choices: string[]
  quantity: number
  unit: PriceBreakdown
  /** Motivo por el que no se puede comprar tal cual. */
  issue: string | null
}

/** Configuración vigente leída directo de la base (sin caché): es la que cobra. */
export async function loadShop(
  payload: Payload,
): Promise<{ settings: FullShopSettings; config: ShopConfig }> {
  const [shop, payments, promos, mpOnline] = await Promise.all([
    payload.findGlobal({ slug: 'shop-settings', depth: 0 }),
    payload.findGlobal({ slug: 'payments', depth: 0 }),
    payload.find({
      collection: 'promotions',
      where: { enabled: { equals: true } },
      depth: 0,
      limit: 100,
      overrideAccess: true,
    }),
    isMercadoPagoConnected(),
  ])
  const settings = withPayments(shop, payments)
  return {
    settings,
    config: toShopConfig(
      settings,
      promos.docs.flatMap((d) => toShopPromo(d) ?? []),
      mpOnline,
    ),
  }
}

/** Lee los productos del carrito de la base y devuelve la selección normalizada con su precio. */
export async function priceCart(
  payload: Payload,
  items: CartItemInput[],
  config: ShopConfig,
): Promise<{ lines: CartLineData[]; missing: number[] }> {
  const ids = [...new Set(items.map((i) => i.productId))]
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
    depth: 1,
    limit: ids.length,
    pagination: false,
  })
  const byId = new Map<number, Product>(docs.map((d) => [d.id, d as Product]))
  const lines: CartLineData[] = []
  const missing: number[] = []
  for (const item of items) {
    const doc = byId.get(item.productId)
    const full = doc ? toShopProduct(doc, config, { full: true }) : null
    if (!full) {
      missing.push(item.productId)
      continue
    }
    const { variants = [], ...product } = full
    // El color es informativo salvo que cambie el precio (filas con color, ver resolveVariant):
    // se respeta el pedido si es válido; si no, solo se anota cuando hay uno solo.
    let color: string | null =
      product.colors.find((c) => c.value === item.color)?.value ??
      (product.colors.length === 1 ? product.colors[0].value : null)
    const variant = variants.length
      ? resolveVariant(variants, { measure: item.measure, color, option: item.option })
      : null
    if (variants.length && !variant) {
      missing.push(item.productId)
      continue
    }
    if (variant) color = variant.color ?? color
    const accessories = product.accessories
      .map((a) => a.value)
      .filter((a) => item.accessories.includes(a))
    lines.push({
      product,
      color,
      accessories,
      measure: variant?.measure ?? null,
      option: variant?.option ?? null,
      choices: resolveChoices(product.choices, item.choices),
      quantity: item.quantity,
      unit: selectionPrice(product, variant, accessories),
      issue: product.availability === 'out_of_stock' || variant?.soldOut ? 'Sin stock.' : null,
    })
  }
  return { lines, missing }
}

export const toPricedLines = (lines: Pick<CartLineData, 'product' | 'unit' | 'quantity'>[]) =>
  lines.map((l) => ({
    productId: l.product.id,
    unit: l.unit,
    quantity: l.quantity,
    promo: l.product.promo,
  }))

/** Busca un cupón activo por su código (sin distinguir mayúsculas). */
export async function findCoupon(payload: Payload, code: string): Promise<Coupon | null> {
  const { docs } = await payload.find({
    collection: 'coupons',
    where: { code: { equals: code.trim().toUpperCase() } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

function newOrderNumber(): string {
  const d = new Date()
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `P${ymd}-${randomInt(1000, 10_000)}`
}

function sourceOf(a: CheckoutData['attribution']): string | undefined {
  if (!a) return undefined
  const utm = [a.utm_source, a.utm_medium, a.utm_campaign].filter(Boolean).join(' / ')
  if (utm) return utm.slice(0, 200)
  if (a.referrer) {
    try {
      return new URL(a.referrer).hostname
    } catch {
      return undefined
    }
  }
  return undefined
}

export type CreatedOrder = {
  orderNumber: string
  url: string
  /** URL de Mercado Pago para pagar ahora (si corresponde). */
  paymentUrl: string | null
  totals: OrderTotals
}

/** Enlace de pago de Mercado Pago para un pedido (también para reintentar un pago). */
export async function paymentLink(
  payload: Payload,
  order: Order,
  url: string,
): Promise<string | null> {
  try {
    const site = absoluteUrl('/')
    return await createPreference({
      orderNumber: order.orderNumber,
      title: `Pedido ${order.orderNumber} — PIRCAS Aberturas`,
      total: order.total ?? 0,
      installments: order.installments ?? 1,
      payer: { name: order.customerName, email: order.customer?.email ?? undefined },
      returnUrl: url,
      notificationUrl: site.startsWith('https://')
        ? absoluteUrl('/api/shop/mercadopago/webhook')
        : null,
    })
  } catch (err) {
    payload.logger.error({ err, order: order.orderNumber }, 'mercadopago preference failed')
    return null
  }
}

/** Crea el pedido con precios, promos, cupón, envío y total recalculados en el servidor. */
export async function createOrder(payload: Payload, data: CheckoutData): Promise<CreatedOrder> {
  const { settings, config } = await loadShop(payload)
  if (!config.enabled)
    throw new SubmissionError('La tienda no está tomando pedidos en este momento.')

  if (!config.payments.some((p) => p.method === data.paymentMethod))
    throw new SubmissionError('Elegí un medio de pago.', {
      paymentMethod: 'Elegí un medio de pago.',
    })
  const shippingMethod = config.shipping.find((m) => m.code === data.shippingCode)
  if (!shippingMethod)
    throw new SubmissionError('Elegí una forma de entrega.', {
      shippingCode: 'Elegí una forma de entrega.',
    })
  const delivery = shippingMethod.type === 'delivery'
  if (data.paymentMethod === 'cash' && delivery)
    throw new SubmissionError('El pago en efectivo es solo para retiro en el taller.', {
      paymentMethod: 'El efectivo es solo para retiro en el taller.',
    })
  if (delivery) {
    const fields: Record<string, string> = {}
    if (!data.address) fields.address = 'Ingresá la dirección de entrega.'
    if (!data.city) fields.city = 'Ingresá la localidad.'
    if (Object.keys(fields).length)
      throw new SubmissionError('Completá la dirección de entrega.', fields)
  }

  const cart = await priceCart(payload, data.items, config)
  if (cart.missing.length || !cart.lines.length)
    throw new SubmissionError('Algunos productos ya no están disponibles. Revisá tu carrito.')
  const blocked = cart.lines.find((l) => l.issue)
  if (blocked)
    throw new SubmissionError(`${blocked.product.name}: ${blocked.issue} Revisá tu carrito.`)

  const priced = toPricedLines(cart.lines)
  const goods = orderTotals(priced, data.paymentMethod)
  let coupon: Coupon | null = null
  let effect: CouponEffect | null = null
  if (data.coupon) {
    coupon = await findCoupon(payload, data.coupon)
    const check = checkCoupon(coupon, goods.subtotal)
    if (!check.ok) throw new SubmissionError(check.error, { coupon: check.error })
    effect = check.effect
  }
  const quoted = shippingQuote(shippingMethod, goods.subtotal)
  const shipping = effect?.type === 'shipping' ? { cost: 0, quoteLater: false } : quoted
  const totals = orderTotals(priced, data.paymentMethod, shipping, effect)
  if (Math.abs(totals.total - data.expectedTotal) > 1)
    throw new SubmissionError(
      'Actualizamos un precio de tu carrito. Revisá el nuevo total y confirmá de nuevo.',
      { total: 'changed' },
    )

  const accessToken = randomBytes(24).toString('hex')
  const base = {
    kind: 'order' as const,
    status: 'pending' as const,
    paymentStatus: 'pending' as const,
    paymentMethod: data.paymentMethod,
    accessToken,
    customerName: data.fullName,
    customer: {
      email: data.email.toLowerCase(),
      phone: data.phone,
      document: data.document || undefined,
      city: data.city || undefined,
    },
    notes: data.notes || undefined,
    source: sourceOf(data.attribution),
    items: cart.lines.map((l) => {
      const unit = unitPriceFor(l.unit, data.paymentMethod)
      return {
        product: l.product.id,
        name: l.product.name,
        variant:
          variantText(
            l.color,
            l.accessories,
            l.measure ?? l.product.measure,
            l.option,
            l.choices,
          ) || undefined,
        sku: l.product.sku || undefined,
        quantity: l.quantity,
        listPrice: l.unit.list,
        unitPrice: unit,
        subtotal: unit * l.quantity,
      }
    }),
    listTotal: totals.list,
    discount: totals.discount,
    promoDiscount: totals.promoDiscount,
    promoLabel: totals.promos.map((p) => p.label).join(' · ') || undefined,
    couponCode: coupon?.code,
    couponDiscount: totals.couponDiscount,
    shippingCost: totals.shipping,
    total: totals.total,
    vatPercent: config.vatPercent,
    installments: totals.installments,
    installmentAmount: totals.installmentAmount,
    shipping: {
      label: shippingMethod.label,
      type: shippingMethod.type,
      quoteLater: shipping.quoteLater,
      address: (delivery && data.address) || undefined,
      city: (delivery && data.city) || undefined,
      province: (delivery && data.province) || undefined,
      zip: (delivery && data.zip) || undefined,
    },
    timeline: [{ date: new Date().toISOString(), label: 'Pedido recibido desde la tienda online' }],
  }

  // El número es aleatorio: ante una colisión (índice único) se reintenta.
  let order: Order | null = null
  for (let attempt = 0; attempt < 4 && !order; attempt++) {
    try {
      order = await payload.create({
        collection: 'orders',
        data: { ...base, orderNumber: newOrderNumber() },
        overrideAccess: true,
      })
    } catch (err) {
      if (attempt === 3) throw err
    }
  }
  if (!order) throw new Error('order not created')

  if (coupon) {
    try {
      await payload.update({
        collection: 'coupons',
        id: coupon.id,
        data: { used: (coupon.used ?? 0) + 1 },
        overrideAccess: true,
      })
    } catch (err) {
      payload.logger.error({ err, coupon: coupon.code }, 'coupon usage update failed')
    }
  }

  const url = orderUrl(order, accessToken)
  const paymentUrl =
    data.paymentMethod === 'mercadopago' && config.mercadopagoOnline
      ? await paymentLink(payload, order, url)
      : null

  // Los emails nunca hacen fallar el pedido.
  try {
    await sendOrderEmails(payload, order, url, settings)
  } catch (err) {
    payload.logger.error({ err, order: order.orderNumber }, 'order emails failed')
  }

  return { orderNumber: order.orderNumber, url, paymentUrl, totals }
}

/** Busca un pedido (o presupuesto anterior) por número y token del enlace. */
export async function findOrderByToken(
  payload: Payload,
  orderNumber: string,
  token: string,
): Promise<Order | null> {
  if (!/^P\d{6}-\d{4}$/.test(orderNumber) || !/^[a-f0-9]{48}$/.test(token)) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { and: [{ orderNumber: { equals: orderNumber } }, { accessToken: { equals: token } }] },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  return docs[0] ?? null
}
