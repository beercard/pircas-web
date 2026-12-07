/**
 * Precios de la tienda (módulo puro: servidor, navegador y tests).
 *
 * Los precios se cargan finales (IVA incluido) y se muestran tal cual. Cada producto
 * tiene un precio de lista (tarjeta, en cuotas sin interés) y un precio con descuento pagando
 * en efectivo (y por transferencia solo si la tienda lo habilita). El navegador muestra; el
 * servidor recalcula todo.
 */

export type PaymentMethod = 'transfer' | 'mercadopago' | 'cash'

export type PriceRules = {
  /** % de descuento pagando en efectivo (el nombre interno quedó de cuando era por transferencia). */
  transferDiscount: number
  /** Cuotas sin interés con tarjeta (1 = sin cuotas). */
  installments: number
  /** El descuento en efectivo también vale pagando por transferencia (configuración general). */
  discountOnTransfer: boolean
}

export const DEFAULT_PRICE_RULES: PriceRules = {
  transferDiscount: 20,
  installments: 3,
  discountOnTransfer: false,
}
export const DEFAULT_VAT_PERCENT = 21

const pct = (n: unknown, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 100 ? n : fallback

/** Reglas efectivas de un producto: lo propio del producto pisa lo general. */
export function resolveRules(
  own: { transferDiscount?: number | null; installments?: number | null },
  defaults: PriceRules,
): PriceRules {
  return {
    // Solo se define en la configuración general (no por producto).
    discountOnTransfer: defaults.discountOnTransfer === true,
    transferDiscount: pct(own.transferDiscount, defaults.transferDiscount),
    installments:
      typeof own.installments === 'number' && own.installments >= 1
        ? Math.floor(own.installments)
        : defaults.installments,
  }
}

/** Suma un porcentaje al precio (hoy 0: los precios se cargan finales). */
export const withVat = (price: number, vatPercent: number) =>
  Math.round(price * (1 + Math.max(0, vatPercent) / 100))

/**
 * Un promocional de menos del 10 % del precio es un error de carga (faltan ceros): no se
 * muestra como oferta.
 */
export const MIN_SALE_RATIO = 0.1

const off = (price: number, discount: number) => Math.round(price * (1 - discount / 100))

export type PriceBreakdown = {
  /** Precio de lista (tarjeta). */
  list: number
  /** Precio anterior tachado (null = sin oferta). */
  compareAt: number | null
  /** % de la oferta sobre el precio anterior. */
  offPercent: number
  /** Precio con el descuento en efectivo (nombre interno histórico). */
  transfer: number
  transferDiscount: number
  /** El precio con descuento también vale pagando por transferencia. */
  discountOnTransfer: boolean
  installments: number
  installmentAmount: number
}

/** Precio final a partir del neto cargado en el panel. `compareNet` = precio sin la oferta. */
export function priceBreakdown(
  net: number,
  rules: PriceRules,
  vatPercent: number,
  compareNet: number | null = null,
): PriceBreakdown {
  const list = Math.max(0, withVat(net, vatPercent))
  const before = compareNet === null ? null : withVat(compareNet, vatPercent)
  // Una "oferta" de más del 90 % es un error de carga: se muestra el precio sin tachar.
  const compareAt =
    before !== null && before > list && list >= before * MIN_SALE_RATIO ? before : null
  const installments = Math.max(1, rules.installments)
  return {
    list,
    compareAt,
    offPercent: compareAt ? Math.round((1 - list / compareAt) * 100) : 0,
    transfer: off(list, rules.transferDiscount),
    transferDiscount: rules.transferDiscount,
    discountOnTransfer: rules.discountOnTransfer === true,
    installments,
    installmentAmount: Math.round(list / installments),
  }
}

/** El medio de pago lleva el descuento en efectivo (siempre en efectivo; transferencia si se habilitó). */
export const hasCashDiscount = (
  b: Pick<PriceBreakdown, 'discountOnTransfer'>,
  method: PaymentMethod,
): boolean => method === 'cash' || (method === 'transfer' && b.discountOnTransfer === true)

/** Cómo se nombra el precio con descuento: "en efectivo" (o "en efectivo o transferencia"). */
export const cashLabel = (b: Pick<PriceBreakdown, 'discountOnTransfer'>): string =>
  b.discountOnTransfer ? 'en efectivo o transferencia' : 'en efectivo'

/** Precio unitario según el medio de pago: con descuento o el de lista. */
export const unitPriceFor = (b: PriceBreakdown, method: PaymentMethod): number =>
  hasCashDiscount(b, method) ? b.transfer : b.list

export const isValidSale = (price: number, salePrice: number | null | undefined): boolean =>
  typeof salePrice === 'number' &&
  Number.isFinite(salePrice) &&
  salePrice > 0 &&
  salePrice < price &&
  salePrice >= price * MIN_SALE_RATIO

/** Precio neto vigente: el menor entre el normal, el promocional y el del % de descuento. */
export function effectiveNet(
  price: number,
  salePrice: number | null | undefined,
  percent: number,
): { net: number; compareNet: number | null } {
  const options = [price]
  if (isValidSale(price, salePrice)) options.push(salePrice as number)
  if (percent > 0) options.push(price * (1 - percent / 100))
  const net = Math.min(...options)
  return { net, compareNet: net < price ? price : null }
}

// --- Promociones por cantidad -------------------------------------------------------------

/** Promo por cantidad de una línea: 2x1, 3x2, 3x1 o "segunda unidad al X %". */
export type QuantityPromo = {
  id: number
  label: string
  /** Cada grupo tiene `take` unidades… */
  take: number
  /** …y se descuenta `percent` en las últimas `discounted` (las más baratas). */
  discounted: number
  percent: number
  /** Se combinan productos distintos de la misma promo. */
  mix: boolean
}

export type PricedLine = {
  productId: number
  unit: PriceBreakdown
  quantity: number
  promo?: QuantityPromo | null
}

export type AppliedPromo = { id: number; label: string; amount: number }

/** Descuento de las promos por cantidad: en cada grupo completo se bonifican las más baratas. */
export function quantityDiscounts(lines: PricedLine[], method: PaymentMethod): AppliedPromo[] {
  const groups = new Map<string, { promo: QuantityPromo; prices: number[] }>()
  for (const { productId, unit, quantity, promo } of lines) {
    if (!promo || promo.take < 2) continue
    const key = promo.mix ? `${promo.id}` : `${promo.id}:${productId}`
    const g = groups.get(key) ?? { promo, prices: [] }
    const price = unitPriceFor(unit, method)
    for (let i = 0; i < quantity; i++) g.prices.push(price)
    groups.set(key, g)
  }
  const out = new Map<number, AppliedPromo>()
  for (const { promo, prices } of groups.values()) {
    prices.sort((a, b) => b - a)
    let amount = 0
    for (let i = 0; i + promo.take <= prices.length; i += promo.take)
      for (const price of prices.slice(i + promo.take - promo.discounted, i + promo.take))
        amount += Math.round((price * promo.percent) / 100)
    if (!amount) continue
    const prev = out.get(promo.id)
    out.set(promo.id, { id: promo.id, label: promo.label, amount: (prev?.amount ?? 0) + amount })
  }
  return [...out.values()]
}

/** Unidades que faltan para completar el próximo grupo de la promo (0 = completo). */
export const unitsToPromo = (promo: QuantityPromo, quantity: number) =>
  (promo.take - (quantity % promo.take)) % promo.take

// --- Envío, cupones y totales -------------------------------------------------------------

export type ShippingQuote = { cost: number; quoteLater: boolean }
export const NO_SHIPPING: ShippingQuote = { cost: 0, quoteLater: false }

export type CouponEffect = { type: 'percent' | 'fixed' | 'shipping'; value: number }

export type OrderTotals = {
  /** Suma a precio de lista. */
  list: number
  /** Ahorro por el medio de pago elegido. */
  discount: number
  promos: AppliedPromo[]
  promoDiscount: number
  /** Productos con el descuento del medio de pago y las promos. */
  subtotal: number
  couponDiscount: number
  shipping: number
  total: number
  itemsCount: number
  /** Cuotas sin interés de todo el pedido (las menores entre los productos). */
  installments: number
  installmentAmount: number
}

export function orderTotals(
  lines: PricedLine[],
  method: PaymentMethod,
  shipping: ShippingQuote = NO_SHIPPING,
  coupon: CouponEffect | null = null,
): OrderTotals {
  let list = 0
  let goods = 0
  let itemsCount = 0
  let installments = Infinity
  for (const { unit, quantity } of lines) {
    list += unit.list * quantity
    goods += unitPriceFor(unit, method) * quantity
    itemsCount += quantity
    installments = Math.min(installments, unit.installments)
  }
  const promos = quantityDiscounts(lines, method)
  const promoDiscount = promos.reduce((sum, p) => sum + p.amount, 0)
  const subtotal = goods - promoDiscount
  const couponDiscount =
    coupon?.type === 'percent'
      ? Math.round((subtotal * Math.min(90, Math.max(0, coupon.value))) / 100)
      : coupon?.type === 'fixed'
        ? Math.min(subtotal, Math.max(0, Math.round(coupon.value)))
        : 0
  const shippingCost =
    shipping.quoteLater || coupon?.type === 'shipping' ? 0 : Math.max(0, Math.round(shipping.cost))
  const total = subtotal - couponDiscount + shippingCost
  const n = Number.isFinite(installments) ? installments : 1
  return {
    list,
    discount: list - goods,
    promos,
    promoDiscount,
    subtotal,
    couponDiscount,
    shipping: shippingCost,
    total,
    itemsCount,
    installments: n,
    installmentAmount: Math.round(total / n),
  }
}

export type ShippingMethodConfig = {
  code: string
  label: string
  type: 'pickup' | 'delivery'
  price?: number | null
  freeFrom?: number | null
  quoteLater?: boolean | null
}

/** Costo de envío: gratis desde cierto monto, o "a coordinar" (se informa después). */
export function shippingQuote(method: ShippingMethodConfig, subtotal: number): ShippingQuote {
  if (method.type === 'pickup') return NO_SHIPPING
  if (method.quoteLater) return { cost: 0, quoteLater: true }
  if (method.freeFrom && subtotal >= method.freeFrom) return NO_SHIPPING
  return { cost: Math.max(0, method.price ?? 0), quoteLater: false }
}

/** Monto que falta para el envío gratis (null = ningún envío lo ofrece). */
export function freeShippingGap(
  methods: ShippingMethodConfig[],
  subtotal: number,
): { goal: number; missing: number } | null {
  const goals = methods
    .filter((m) => m.type === 'delivery' && !m.quoteLater && m.freeFrom && m.freeFrom > 0)
    .map((m) => m.freeFrom as number)
  if (!goals.length) return null
  const goal = Math.min(...goals)
  return { goal, missing: Math.max(0, goal - subtotal) }
}

export type CouponRule = {
  type: 'percent' | 'fixed' | 'shipping'
  value?: number | null
  enabled?: boolean | null
  minTotal?: number | null
  startsAt?: string | null
  endsAt?: string | null
  usageLimit?: number | null
  used?: number | null
}

/** Valida un cupón contra el subtotal (con el descuento del medio de pago y las promos). */
export function checkCoupon(
  c: CouponRule | null | undefined,
  subtotal: number,
  now = Date.now(),
): { ok: true; effect: CouponEffect } | { ok: false; error: string } {
  if (!c || c.enabled === false || (c.type !== 'shipping' && !((c.value ?? 0) > 0)))
    return { ok: false, error: 'El cupón no existe o ya no está activo.' }
  if (c.startsAt && Date.parse(c.startsAt) > now)
    return { ok: false, error: 'El cupón todavía no está vigente.' }
  if (c.endsAt && Date.parse(c.endsAt) < now) return { ok: false, error: 'El cupón está vencido.' }
  if (c.usageLimit && (c.used ?? 0) >= c.usageLimit)
    return { ok: false, error: 'El cupón ya alcanzó su límite de usos.' }
  if (c.minTotal && subtotal < c.minTotal)
    return { ok: false, error: `El cupón vale desde ${formatPrice(c.minTotal)} de compra.` }
  return { ok: true, effect: { type: c.type, value: c.value ?? 0 } }
}

export function formatPrice(n: number): string {
  // Espacio duro: el signo nunca queda separado del número.
  return '$ ' + Math.round(n).toLocaleString('es-AR')
}
