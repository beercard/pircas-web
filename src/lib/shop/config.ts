import type { Media, Payment, Product, ShopSetting } from '@/payload-types'
import { getPaymentSettings, getShopSettings } from '@/lib/data/globals'
import { isPopulated } from '@/lib/data/populated'
import { getPromotions } from '@/lib/data/promotions'
import { CARD_VARIANTS, mediaVariant } from '@/lib/media'

import { isMercadoPagoConnected } from './mercadopago'
import {
  ACCESSORIES,
  COLORS,
  type AccessoryValue,
  type Availability,
  type ColorValue,
} from './options'
import {
  DEFAULT_PRICE_RULES,
  effectiveNet,
  priceBreakdown,
  resolveRules,
  type PaymentMethod,
  type PriceBreakdown,
  type PriceRules,
  type QuantityPromo,
  type ShippingMethodConfig,
} from './pricing'
import { promoFor, type ShopPromo } from './promotions'
import type { ChoiceGroup, VariantRow } from './variants'

/** Configuración de la tienda apta para el navegador (sin datos bancarios, cupones ni emails). */
export type ShopConfig = {
  enabled: boolean
  announcement: string | null
  rules: PriceRules
  /** % que se suma a los precios cargados: 0, porque se cargan finales (IVA incluido). */
  vatPercent: number
  /** Plazo de entrega general (cada producto puede tener el suyo). */
  deliveryTime: string | null
  shipping: (ShippingMethodConfig & { description: string | null })[]
  payments: { method: PaymentMethod; label: string; hint: string }[]
  mercadopagoOnline: boolean
  promos: ShopPromo[]
}

const DEFAULT_SHIPPING: ShopConfig['shipping'] = [
  {
    code: 'retiro',
    label: 'Retiro en el taller',
    type: 'pickup',
    description: 'Coronda, Santa Fe. Te avisamos cuando esté listo.',
  },
  {
    code: 'envio',
    label: 'Envío a domicilio',
    type: 'delivery',
    quoteLater: true,
    description: 'Coordinamos el costo según tu localidad.',
  },
]

/** Configuración de la tienda junto con los medios de pago (se cargan en globals separados). */
export type FullShopSettings = ShopSetting & Pick<Payment, 'mercadopago' | 'transfer' | 'cash'>

export const withPayments = (
  settings: ShopSetting,
  payments: Payment | null | undefined,
): FullShopSettings => ({
  ...settings,
  mercadopago: payments?.mercadopago,
  transfer: payments?.transfer,
  cash: payments?.cash,
})

export function toShopConfig(
  settings: FullShopSettings | null | undefined,
  promos: ShopPromo[] = [],
  /** Si hay credenciales de Mercado Pago para cobrar online. */
  mpOnline = false,
): ShopConfig {
  const rules = resolveRules(
    { transferDiscount: settings?.transferDiscount, installments: settings?.installments },
    { ...DEFAULT_PRICE_RULES, discountOnTransfer: settings?.discountOnTransfer === true },
  )
  const shipping = (settings?.shippingMethods ?? [])
    .filter((m) => m.label)
    .map((m, i) => ({
      code: m.id || `m${i}`,
      label: m.label,
      type: m.type,
      price: m.price,
      freeFrom: m.freeFrom,
      // Sin precio cargado, el envío se coordina (nunca se ofrece gratis por error).
      quoteLater: m.type === 'delivery' && (Boolean(m.quoteLater) || typeof m.price !== 'number'),
      description: m.description || null,
    }))
  const payments: ShopConfig['payments'] = []
  if (settings?.mercadopago?.enabled !== false)
    payments.push({
      method: 'mercadopago',
      label: 'Tarjeta o Mercado Pago',
      hint: mpOnline ? 'Pagás online de forma segura.' : 'Te enviamos el link de pago.',
    })
  if (settings?.transfer?.enabled !== false)
    payments.push({
      method: 'transfer',
      label: 'Transferencia bancaria',
      hint: 'Te mostramos los datos al confirmar.',
    })
  if (settings?.cash?.enabled !== false)
    payments.push({ method: 'cash', label: 'Efectivo al retirar', hint: 'Pagás en el taller.' })
  return {
    enabled: settings?.enabled !== false,
    announcement: settings?.announcement?.trim() || null,
    rules,
    // Los precios del panel son finales (IVA incluido): no se suma nada.
    vatPercent: 0,
    deliveryTime: settings?.deliveryTime?.trim() || null,
    shipping: shipping.length ? shipping : DEFAULT_SHIPPING,
    payments,
    mercadopagoOnline: mpOnline,
    promos,
  }
}

export async function getShopConfig(): Promise<ShopConfig> {
  const [settings, payments, promos, mpOnline] = await Promise.all([
    getShopSettings(),
    getPaymentSettings(),
    getPromotions(),
    isMercadoPagoConnected(),
  ])
  return toShopConfig(withPayments(settings, payments), promos, mpOnline)
}

/** Producto de la tienda (tarjeta, ficha y carrito). */
export type ShopProduct = {
  id: number
  slug: string
  name: string
  categoryId: number | null
  category: string | null
  categorySlug: string | null
  /** Línea a la que pertenece (filtro de la tienda). */
  lineSlug: string | null
  line: string | null
  image: { url: string; alt: string } | null
  colors: { value: ColorValue; label: string; hex: string }[]
  /** Accesorios opcionales con su precio. */
  accessories: { value: AccessoryValue; label: string; net: number }[]
  /** Promo por cantidad (2x1, 3x2, 2.ª unidad…). */
  promo: QuantityPromo | null
  /** Precio final más bajo del producto. */
  price: PriceBreakdown
  /** Tiene combinaciones con distinto precio (se muestra "desde"). */
  priceVaries: boolean
  /** Precio final de medida única, con la oferta (0 si tiene medidas). */
  net: number
  compareNet: number | null
  rules: PriceRules
  vat: number
  /**
   * Medida única: la del producto o, si sus filas de "Medidas y precios" tienen todas la misma
   * medida (ej. Modena: vidrio simple / DVH), esa.
   */
  measure: string | null
  /** Cantidad de medidas distintas en "Medidas y precios" (0 = sin filas). */
  measureCount: number
  /** Combinaciones con su precio. Solo viaja en la ficha del producto. */
  variants?: VariantRow[]
  /** Título del selector de opción (ej. "Reja"). */
  optionLabel: string | null
  /** Elecciones que no cambian el precio (giro, tipo de vidrio…). */
  choices: ChoiceGroup[]
  /** Hay que elegir algo antes de comprar (medida, opción con precio o elección). */
  needsChoice: boolean
  availability: Availability
  /** Hay medidas en stock y otras a pedido (la tarjeta dice "Stock en algunas medidas"). */
  partialStock: boolean
  deliveryTime: string | null
  sku: string | null
  featured: boolean
}

/** Filas válidas de "Medidas y precios" (medida y precio cargados). */
export function variantRows(p: Product): (VariantRow & { sale: number | null })[] {
  return (p.shop?.variants ?? []).flatMap((v) =>
    v?.measure?.trim() && typeof v.price === 'number' && v.price > 0
      ? [
          {
            measure: v.measure.trim(),
            color: v.color ?? null,
            option: v.option?.trim() || null,
            price: v.price,
            sale: v.salePrice ?? null,
            soldOut: Boolean(v.soldOut),
            availability: v.availability ?? null,
          },
        ]
      : [],
  )
}

/** Id de la categoría principal (una promo de "Puertas" vale para sus subcategorías). */
const parentId = (c: { parent?: unknown } | null): number | null =>
  typeof c?.parent === 'number'
    ? c.parent
    : c?.parent && typeof c.parent === 'object' && 'id' in c.parent
      ? (c.parent as { id: number }).id
      : null

const choiceGroups = (p: Product): ChoiceGroup[] =>
  (p.shop?.choices ?? []).flatMap((c) => {
    const values = (c?.values ?? []).map((v) => v.trim()).filter(Boolean)
    return c?.label?.trim() && values.length ? [{ label: c.label.trim(), values }] : []
  })

export const isSellable = (p: Product): boolean =>
  Boolean(
    p.shop?.enabled &&
    ((typeof p.shop.price === 'number' && p.shop.price > 0) || variantRows(p).length > 0),
  )

/**
 * `full` agrega las combinaciones de medida / color / opción: solo para la ficha, para no
 * engordar los listados.
 */
export function toShopProduct(
  p: Product,
  config: Pick<ShopConfig, 'rules' | 'vatPercent' | 'deliveryTime' | 'promos'>,
  { full = false } = {},
): ShopProduct | null {
  if (!isSellable(p) || !p.slug) return null
  const shop = p.shop!
  const img = p.featuredImage as Media | number | null | undefined
  const media = img && typeof img === 'object' ? img : null
  // Recorte 4:3 de tarjeta y, si no existe (fotos chicas), otro tamaño; el original al final.
  const thumb = mediaVariant(media, CARD_VARIANTS)?.url
  const category = isPopulated(p.category) ? p.category : null
  const line = isPopulated(p.line) ? p.line : null
  const promo = promoFor(config.promos, {
    id: p.id,
    categoryId: category?.id ?? null,
    parentCategoryId: parentId(category),
    lineId: line?.id ?? (typeof p.line === 'number' ? p.line : null),
  })
  const percent = promo?.percent ?? 0
  const rows: VariantRow[] = variantRows(p).map(({ sale, ...r }) => {
    const e = effectiveNet(r.price, sale, percent)
    return { ...r, price: e.net, compare: e.compareNet }
  })
  const single = rows.length ? null : effectiveNet(shop.price!, shop.salePrice, percent)
  const rules = resolveRules(shop, config.rules)
  // Con medidas, los colores salen de las filas (si el precio cambia por color).
  const rowColors = new Set(rows.map((r) => r.color).filter(Boolean))
  const colorValues = rowColors.size ? [...rowColors] : (shop.colors ?? [])
  const colors = COLORS.filter((c) => colorValues.includes(c.value)).map((c) => ({ ...c }))
  const choices = choiceGroups(p)
  const accessories = ACCESSORIES.flatMap((a) => {
    const row = (shop.accessories ?? []).find(
      (x) => x?.kind === a.value && typeof x.price === 'number' && x.price >= 0,
    )
    return row ? [{ ...a, net: row.price }] : []
  })
  // El precio "desde" sale de lo que se puede comprar.
  const buyable = rows.filter((r) => !r.soldOut)
  const cheapest = (buyable.length ? buyable : rows).reduce<VariantRow | null>(
    (min, r) => (!min || r.price < min.price ? r : min),
    null,
  )
  const measures = new Set(rows.map((r) => r.measure))
  const net = cheapest?.price ?? single!.net
  const compareNet = cheapest ? (cheapest.compare ?? null) : single!.compareNet
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    categoryId: category?.id ?? (typeof p.category === 'number' ? p.category : null),
    category: category?.name ?? null,
    categorySlug: category?.slug ?? null,
    lineSlug: line?.slug ?? null,
    line: line?.name ?? null,
    image: thumb ? { url: thumb, alt: media?.alt || p.name } : null,
    colors,
    accessories,
    promo: promo?.quantity ?? null,
    price: priceBreakdown(net, rules, config.vatPercent, compareNet),
    priceVaries: rows.some((r) => r.price > net),
    net: rows.length ? 0 : net,
    compareNet: rows.length ? null : compareNet,
    rules,
    vat: config.vatPercent,
    measure: rows.length
      ? measures.size === 1
        ? rows[0].measure
        : null
      : shop.measure?.trim() || null,
    measureCount: measures.size,
    ...(full && rows.length ? { variants: rows } : {}),
    optionLabel: shop.optionLabel?.trim() || null,
    choices,
    // Los colores son informativos: solo obligan a elegir si cambian el precio (filas con color).
    needsChoice: rows.length > 0 || choices.some((c) => c.values.length > 1) || rowColors.size > 1,
    availability:
      rows.length > 0 && !buyable.length ? 'out_of_stock' : (shop.availability ?? 'available'),
    partialStock:
      buyable.some((r) => r.availability === 'in_stock') &&
      buyable.some((r) => r.availability === 'made_to_order'),
    deliveryTime: shop.deliveryTime?.trim() || config.deliveryTime,
    sku: shop.sku?.trim() || null,
    featured: Boolean(p.featured),
  }
}
