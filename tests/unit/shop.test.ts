import { describe, expect, it } from 'vitest'

import type { Product } from '@/payload-types'
import { toShopConfig, toShopProduct } from '@/lib/shop/config'
import { toWhatsAppNumber } from '@/lib/shop/links'
import { variantText } from '@/lib/shop/options'
import {
  cashLabel,
  checkCoupon,
  DEFAULT_PRICE_RULES,
  effectiveNet,
  isValidSale,
  freeShippingGap,
  orderTotals,
  priceBreakdown,
  quantityDiscounts,
  resolveRules,
  shippingQuote,
  unitPriceFor,
  type QuantityPromo,
} from '@/lib/shop/pricing'
import { promoFor, toShopPromo, type ShopPromo } from '@/lib/shop/promotions'
import { checkoutSchema } from '@/lib/shop/schema'
import { matchesSearch } from '@/lib/shop/search'
import { selectionPrice } from '@/lib/shop/selection'

const unit = (list: number) => priceBreakdown(list, DEFAULT_PRICE_RULES, 0)
const promo = (over: Partial<QuantityPromo> = {}): QuantityPromo => ({
  id: 1,
  label: '2x1',
  take: 2,
  discounted: 1,
  percent: 100,
  mix: false,
  ...over,
})

describe('precios', () => {
  it('muestra el final con IVA, precio en efectivo y cuotas', () => {
    expect(priceBreakdown(100000, DEFAULT_PRICE_RULES, 21)).toMatchObject({
      list: 121000,
      compareAt: null,
      transfer: 96800,
      installmentAmount: 40333,
    })
  })

  it('oferta: precio anterior y % OFF', () => {
    expect(priceBreakdown(80000, DEFAULT_PRICE_RULES, 21, 100000)).toMatchObject({
      list: 96800,
      compareAt: 121000,
      offPercent: 20,
    })
  })

  it('vale el menor entre el promocional y el % (no se acumulan)', () => {
    expect(effectiveNet(100, 85, 10)).toEqual({ net: 85, compareNet: 100 })
    expect(effectiveNet(100, 95, 10)).toEqual({ net: 90, compareNet: 100 })
    expect(effectiveNet(100, null, 0)).toEqual({ net: 100, compareNet: null })
    expect(effectiveNet(100, 120, 0)).toEqual({ net: 100, compareNet: null })
  })

  it('ignora descuentos inválidos y usa los generales', () => {
    expect(resolveRules({ transferDiscount: 120, installments: 0 }, DEFAULT_PRICE_RULES)).toEqual(
      DEFAULT_PRICE_RULES,
    )
  })

  it('un promocional de menos del 10 % del precio no es oferta (error de carga)', () => {
    expect(isValidSale(106750, 106)).toBe(false)
    expect(isValidSale(100, 10)).toBe(true)
    expect(isValidSale(100, 9.99)).toBe(false)
    expect(isValidSale(100, 100)).toBe(false)
    expect(effectiveNet(106750, 106, 0)).toEqual({ net: 106750, compareNet: null })
    expect(effectiveNet(100, 10, 0)).toEqual({ net: 10, compareNet: 100 })
    // Y la ficha nunca muestra una "oferta" de más del 90 % aunque llegue así.
    expect(priceBreakdown(106, DEFAULT_PRICE_RULES, 0, 106750)).toMatchObject({
      compareAt: null,
      offPercent: 0,
    })
  })
})

describe('descuento en efectivo', () => {
  const b = priceBreakdown(100000, DEFAULT_PRICE_RULES, 0)
  const onTransfer = priceBreakdown(100000, { ...DEFAULT_PRICE_RULES, discountOnTransfer: true }, 0)

  it('vale en efectivo; la transferencia y la tarjeta pagan el precio de lista', () => {
    expect(unitPriceFor(b, 'cash')).toBe(80000)
    expect(unitPriceFor(b, 'transfer')).toBe(100000)
    expect(unitPriceFor(b, 'mercadopago')).toBe(100000)
    expect(cashLabel(b)).toBe('en efectivo')
  })

  it('vale también por transferencia si la tienda lo habilita', () => {
    expect(unitPriceFor(onTransfer, 'cash')).toBe(80000)
    expect(unitPriceFor(onTransfer, 'transfer')).toBe(80000)
    expect(unitPriceFor(onTransfer, 'mercadopago')).toBe(100000)
    expect(cashLabel(onTransfer)).toBe('en efectivo o transferencia')
  })

  it('sale de la configuración general (por defecto, apagado)', () => {
    expect(toShopConfig(null).rules.discountOnTransfer).toBe(false)
    const cfg = toShopConfig({ transferDiscount: 10, discountOnTransfer: true } as never)
    expect(cfg.rules).toMatchObject({ transferDiscount: 10, discountOnTransfer: true })
    // El % propio de un producto no cambia si vale para transferencia.
    expect(resolveRules({ transferDiscount: 15 }, cfg.rules)).toMatchObject({
      transferDiscount: 15,
      discountOnTransfer: true,
    })
  })

  it('el total del pedido sigue la misma regla', () => {
    const lines = [{ productId: 1, unit: b, quantity: 1 }]
    expect(orderTotals(lines, 'cash')).toMatchObject({ discount: 20000, total: 80000 })
    expect(orderTotals(lines, 'transfer')).toMatchObject({ discount: 0, total: 100000 })
    const on = [{ productId: 1, unit: onTransfer, quantity: 1 }]
    expect(orderTotals(on, 'transfer')).toMatchObject({ discount: 20000, total: 80000 })
  })
})

describe('promociones por cantidad', () => {
  const line = (list: number, quantity: number, p: QuantityPromo, productId = 1) => ({
    productId,
    unit: unit(list),
    quantity,
    promo: p,
  })

  it('2x1, 3x2 y 3x1', () => {
    const d = (p: QuantityPromo, n: number) =>
      quantityDiscounts([line(1000, n, p)], 'mercadopago')[0]?.amount ?? 0
    expect([1, 2, 3, 4].map((n) => d(promo(), n))).toEqual([0, 1000, 1000, 2000])
    expect([2, 3, 6].map((n) => d(promo({ take: 3, discounted: 1 }), n))).toEqual([0, 1000, 2000])
    expect([2, 3].map((n) => d(promo({ take: 3, discounted: 2 }), n))).toEqual([0, 2000])
  })

  it('segunda unidad al 50 %', () => {
    expect(
      quantityDiscounts([line(1000, 2, promo({ percent: 50 }))], 'mercadopago')[0].amount,
    ).toBe(500)
  })

  it('bonifica la más barata, y solo mezcla productos si se pide', () => {
    const lines = (mix: boolean) => [
      line(1000, 1, promo({ mix }), 1),
      line(600, 1, promo({ mix }), 2),
    ]
    expect(quantityDiscounts(lines(false), 'mercadopago')).toEqual([])
    expect(quantityDiscounts(lines(true), 'mercadopago')[0].amount).toBe(600)
  })

  it('usa el precio del medio de pago elegido', () => {
    expect(quantityDiscounts([line(1000, 2, promo())], 'cash')[0].amount).toBe(800)
    expect(quantityDiscounts([line(1000, 2, promo())], 'transfer')[0].amount).toBe(1000)
  })
})

describe('a qué productos se aplica una promo', () => {
  const base = { id: 1, name: 'x', enabled: true, updatedAt: '', createdAt: '' }
  const target = { id: 5, categoryId: 20, parentCategoryId: 10, lineId: 3 }
  const make = (over: object) => toShopPromo({ ...base, ...over } as never) as ShopPromo

  it('arma el cartel y descarta las mal cargadas', () => {
    expect(make({ type: 'nxm', scope: 'all', take: 3, pay: 2 }).label).toBe('3x2')
    expect(make({ type: 'percent', scope: 'all', percent: 15 }).label).toBe('15% OFF')
    expect(make({ type: 'nxm', scope: 'all', take: 2, pay: 2 })).toBeNull()
    expect(make({ type: 'percent', scope: 'all' })).toBeNull()
  })

  it('por categoría principal, producto, vigencia y prioridad', () => {
    const cat = make({ type: 'percent', scope: 'categories', percent: 10, categories: [10] })
    expect(promoFor([cat], target)?.percent).toBe(10)
    expect(promoFor([cat], { ...target, parentCategoryId: null })).toBeNull()
    const old = make({ type: 'percent', scope: 'all', percent: 10, endsAt: '2020-01-01T00:00:00Z' })
    expect(promoFor([old], target)).toBeNull()
    const top = make({
      id: 2,
      type: 'percent',
      scope: 'products',
      products: [5],
      percent: 30,
      priority: 5,
    })
    expect(promoFor([cat, top], target)?.percent).toBe(30)
  })
})

describe('totales del pedido', () => {
  const lines = [{ productId: 1, unit: unit(10000), quantity: 2, promo: promo() }]

  it('medio de pago + promo + cupón + envío', () => {
    const t = orderTotals(
      lines,
      'cash',
      { cost: 3000, quoteLater: false },
      { type: 'percent', value: 10 },
    )
    expect(t).toMatchObject({
      list: 20000,
      discount: 4000,
      promoDiscount: 8000,
      subtotal: 8000,
      couponDiscount: 800,
      shipping: 3000,
      total: 10200,
    })
  })

  it('cupón fijo nunca deja el total negativo y el de envío lo bonifica', () => {
    expect(
      orderTotals(lines, 'mercadopago', undefined, { type: 'fixed', value: 99999 }).total,
    ).toBe(0)
    expect(
      orderTotals(
        lines,
        'mercadopago',
        { cost: 3000, quoteLater: false },
        { type: 'shipping', value: 0 },
      ).total,
    ).toBe(10000)
  })

  it('valida vigencia, mínimo y usos del cupón', () => {
    const c = { type: 'percent' as const, value: 10, enabled: true }
    expect(checkCoupon(c, 100).ok).toBe(true)
    expect(checkCoupon(null, 100).ok).toBe(false)
    expect(checkCoupon({ ...c, minTotal: 200 }, 100).ok).toBe(false)
    expect(checkCoupon({ ...c, usageLimit: 1, used: 1 }, 100).ok).toBe(false)
    expect(checkCoupon({ ...c, endsAt: '2020-01-01T00:00:00Z' }, 100).ok).toBe(false)
  })

  it('envío gratis desde un monto, a coordinar y retiro', () => {
    const m = {
      code: 'e',
      label: 'Envío',
      type: 'delivery' as const,
      price: 5000,
      freeFrom: 100000,
    }
    expect(shippingQuote(m, 50000).cost).toBe(5000)
    expect(shippingQuote(m, 150000).cost).toBe(0)
    expect(shippingQuote({ ...m, quoteLater: true }, 1).quoteLater).toBe(true)
    expect(shippingQuote({ ...m, type: 'pickup' }, 1).cost).toBe(0)
    expect(freeShippingGap([m], 60000)).toEqual({ goal: 100000, missing: 40000 })
    expect(freeShippingGap([{ ...m, quoteLater: true }], 60000)).toBeNull()
  })
})

describe('producto de la tienda', () => {
  const config = { rules: DEFAULT_PRICE_RULES, vatPercent: 21, deliveryTime: null, promos: [] }
  const product = (shop: object) =>
    ({ id: 1, slug: 'v', name: 'Ventana', category: { id: 2, name: 'V' }, shop }) as Product

  it('"desde" sale de la medida más barata que se puede comprar', () => {
    const p = toShopProduct(
      product({
        enabled: true,
        variants: [
          { measure: '1 x 1', price: 1000, soldOut: true },
          { measure: '2 x 1', price: 2000, salePrice: 1500 },
          { measure: '2 x 2', price: 3000 },
        ],
        accessories: [{ kind: 'reja', price: 100 }],
      }),
      config,
      { full: true },
    )!
    expect(p.price).toMatchObject({ list: 1815, compareAt: 2420 })
    expect(p.priceVaries).toBe(true)
    const row = p.variants!.find((v) => v.measure === '2 x 1')!
    expect(selectionPrice(p, row, ['reja'])).toMatchObject({ list: 1936, compareAt: 2541 })
  })

  it('una medida por producto: accesorios opcionales suman al precio', () => {
    const p = toShopProduct(
      product({
        enabled: true,
        price: 100000,
        measure: '1,00 × 1,00 m',
        colors: ['blanco'],
        availability: 'in_stock',
        accessories: [
          { kind: 'mosquitero', price: 20000 },
          { kind: 'reja', price: 50000 },
        ],
      }),
      { ...config, vatPercent: 0 },
      { full: true },
    )!
    expect(p).toMatchObject({
      measure: '1,00 × 1,00 m',
      measureCount: 0,
      priceVaries: false,
      // Un solo color es informativo: no obliga a pasar por la ficha.
      needsChoice: false,
      availability: 'in_stock',
    })
    expect(p.variants).toBeUndefined()
    expect(p.accessories.map((a) => a.value)).toEqual(['mosquitero', 'reja'])
    expect(selectionPrice(p, null, ['mosquitero']).list).toBe(120000)
    expect(selectionPrice(p, null, ['mosquitero', 'reja']).list).toBe(170000)
  })

  it('Modena: vidrio simple / DVH en la misma medida, "desde" el simple', () => {
    const p = toShopProduct(
      product({
        enabled: true,
        optionLabel: 'Vidrio',
        variants: [
          { measure: '1,50 × 1,10 m', option: 'Vidrio simple', price: 300000 },
          { measure: '1,50 × 1,10 m', option: 'DVH', price: 420000 },
        ],
      }),
      { ...config, vatPercent: 0 },
      { full: true },
    )!
    expect(p).toMatchObject({
      measure: '1,50 × 1,10 m',
      measureCount: 1,
      priceVaries: true,
      needsChoice: true,
    })
    expect(p.price.list).toBe(300000)
    const dvh = p.variants!.find((v) => v.option === 'DVH')!
    expect(selectionPrice(p, dvh, []).list).toBe(420000)
  })

  it('sin medidas disponibles queda sin stock', () => {
    const p = toShopProduct(
      product({ enabled: true, variants: [{ measure: '1 x 1', price: 1000, soldOut: true }] }),
      config,
    )!
    expect(p.availability).toBe('out_of_stock')
  })
})

describe('textos y búsqueda', () => {
  it('describe color, medida y accesorios', () => {
    expect(variantText('negro', ['mosquitero', 'reja'], '1,50 × 1,10 m')).toBe(
      'Negro · 1,50 × 1,10 m · Con mosquitero y reja',
    )
  })

  it('normaliza celulares argentinos para WhatsApp', () => {
    expect(toWhatsAppNumber('342 15 5112233')).toBe('5493425112233')
    expect(toWhatsAppNumber('+54 9 342 511-2233')).toBe('5493425112233')
    expect(toWhatsAppNumber('123')).toBeNull()
  })

  it('busca sin acentos, con plurales y por palabras sueltas', () => {
    expect(matchesSearch('ventanas corredizas', ['Ventana corrediza', 'Ventanas'])).toBe(true)
    expect(matchesSearch('puerta modena', ['Puerta Módena ciega'])).toBe(true)
    expect(matchesSearch('mampara', ['Puerta Módena'])).toBe(false)
  })
})

describe('checkout', () => {
  const base = {
    items: [{ productId: 1, color: 'blanco', accessories: ['reja', 'mosquitero'], quantity: 2 }],
    fullName: 'Ana Pérez',
    email: 'ana@example.com',
    phone: '342 555 0100',
    shippingCode: 'retiro',
    paymentMethod: 'transfer',
    expectedTotal: 1000,
  }

  it('acepta un pedido válido', () => {
    const r = checkoutSchema.safeParse(base)
    expect(r.success).toBe(true)
    expect(r.data?.items[0].accessories).toEqual(['mosquitero', 'reja'])
  })

  it('no acepta precios ni campos extra enviados por el navegador', () => {
    expect(checkoutSchema.safeParse({ ...base, total: 1 }).success).toBe(false)
  })

  it('exige contacto y valida cantidades', () => {
    expect(checkoutSchema.safeParse({ ...base, email: '' }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, phone: '12' }).success).toBe(false)
    expect(
      checkoutSchema.safeParse({ ...base, items: [{ productId: 1, quantity: 0 }] }).success,
    ).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, items: [] }).success).toBe(false)
  })
})
