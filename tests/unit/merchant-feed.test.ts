import { describe, expect, it } from 'vitest'

import type { Product } from '@/payload-types'
import type { ShopProduct } from '@/lib/shop/config'
import {
  buildFeedItems,
  googleCategoryFor,
  plainText,
  renderFeedXml,
  type FeedInput,
} from '@/lib/shop/merchant-feed'

const SITE = 'https://pircas.com.ar'
const rules = { cashDiscount: 10, transferDiscount: 10, discountOnTransfer: false, installments: 3 }

const media = (id: number, extra: Record<string, unknown> = {}) =>
  ({ id, url: `/api/media/file/foto-${id}.webp`, watermarked: true, ...extra }) as never

function shop(partial: Partial<ShopProduct>): ShopProduct {
  return {
    id: 1,
    slug: 'puerta-modelo-103',
    name: 'Puerta modelo 103',
    net: 0,
    compareNet: null,
    rules,
    vat: 0,
    accessories: [],
    availability: 'in_stock',
    measure: null,
    variants: [],
    ...partial,
  } as unknown as ShopProduct
}

const door: FeedInput = {
  product: {
    id: 1,
    name: 'Puerta modelo 103',
    shop: { sku: 'PE103-70' },
    featuredImage: media(10, { cleanUrl: 'https://blob.example/sin-logo/10-puerta.webp' }),
    gallery: [media(11)],
    shortDescription: 'Puerta de abrir de aluminio.',
    description: {
      root: {
        children: [
          { type: 'paragraph', children: [{ text: 'Puerta de abrir, línea económica.' }] },
          { type: 'paragraph', children: [{ text: 'Mano: derecha o izquierda.' }] },
        ],
      },
    },
  } as unknown as Product,
  shop: shop({
    variants: [
      { measure: '0,70 × 2,00 m', option: null, color: null, price: 240917, compare: null },
      { measure: '0,90 × 2,00 m', option: null, color: null, price: 268795, soldOut: true },
    ] as never,
  }),
  categoryPath: ['Puertas exteriores', 'Con vidrio'],
}

describe('feed de Google Merchant Center', () => {
  const { items, skipped } = buildFeedItems(
    [
      door,
      {
        product: { id: 2, name: 'Mampara lineal', shop: {}, featuredImage: null } as never,
        shop: shop({ net: 520000, slug: 'mampara-lineal' }),
        categoryPath: ['Mamparas'],
      },
    ],
    { siteUrl: SITE, brand: 'Pircas' },
  )

  it('una entrada por ancho, agrupadas, con precio y disponibilidad de cada una', () => {
    expect(items.map((i) => [i.id, i.title, i.price, i.availability, i.itemGroupId])).toEqual([
      [
        'PE103-70-0-70-x-2-00-m',
        'Puerta modelo 103 · 0,70 × 2,00 m',
        240917,
        'in_stock',
        'PE103-70',
      ],
      [
        'PE103-70-0-90-x-2-00-m',
        'Puerta modelo 103 · 0,90 × 2,00 m',
        268795,
        'out_of_stock',
        'PE103-70',
      ],
    ])
    expect(items[0].link).toBe(
      'https://pircas.com.ar/productos/puerta-modelo-103?medida=0%2C70+%C3%97+2%2C00+m',
    )
  })

  it('usa la foto sin logo y las demás fotos con URL completa', () => {
    expect(items[0].imageLink).toBe('https://blob.example/sin-logo/10-puerta.webp')
    expect(items[0].watermarked).toBe(false)
    expect(items[0].additionalImageLinks).toEqual([
      'https://pircas.com.ar/api/media/file/foto-11.webp',
    ])
  })

  it('sin foto no entra (Google lo rechaza)', () => {
    expect(skipped).toEqual([{ name: 'Mampara lineal', reason: 'sin foto' }])
  })

  it('categoría de Google, tipo de producto y descripción en texto', () => {
    expect(items[0].googleCategory).toBe('Hardware > Building Materials > Doors')
    expect(items[0].productType).toBe('Puertas exteriores > Con vidrio')
    expect(googleCategoryFor('Ventiluz y aireadores')).toBe(
      'Hardware > Building Materials > Windows',
    )
    expect(googleCategoryFor('Mamparas')).toBeNull()
    expect(plainText(door.product.description)).toBe(
      'Puerta de abrir, línea económica.\n\nMano: derecha o izquierda.',
    )
  })

  it('XML válido con precio en pesos y caracteres escapados', () => {
    const xml = renderFeedXml([{ ...items[0], title: 'Puerta "103" & <ok>' }], {
      title: 'Pircas',
      siteUrl: SITE,
      skipped,
    })
    expect(xml).toContain('<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">')
    expect(xml).toContain('<g:price>240917.00 ARS</g:price>')
    expect(xml).toContain('<title>Puerta &quot;103&quot; &amp; &lt;ok&gt;</title>')
    expect(xml).toContain('<g:identifier_exists>no</g:identifier_exists>')
    expect(xml).toContain('<!-- No incluidos: 1 (Mampara lineal: sin foto) -->')
  })
})
