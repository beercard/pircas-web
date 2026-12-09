/**
 * Feed de productos para Google Merchant Center (Google Shopping / Performance Max).
 * Formato RSS 2.0 con el espacio de nombres `g:` — https://support.google.com/merchants/answer/7052112
 *
 * - Una entrada por cada combinación que se compra con su propio precio (cada ancho de una
 *   puerta, vidrio simple / DVH en Modena…), agrupadas con `item_group_id`.
 * - El precio es el de lista que se ve en la ficha (con IVA); si hay oferta, `sale_price`.
 * - Quedan afuera los productos sin precio o sin foto (Google los rechaza).
 * - La foto: la "Foto para Google Shopping" del producto, o la versión sin logo de la foto
 *   principal (Google no acepta logos superpuestos), o la foto principal.
 */
import type { Media, Product, ProductCategory } from '@/payload-types'
import { LARGE_VARIANTS, mediaVariant } from '@/lib/media'
import { slugify } from '@/lib/slugify'

import { selectionPrice } from './selection'
import type { ShopProduct } from './config'
import type { VariantRow } from './variants'

export type FeedItem = {
  id: string
  title: string
  description: string
  link: string
  imageLink: string
  additionalImageLinks: string[]
  price: number
  salePrice: number | null
  availability: 'in_stock' | 'out_of_stock'
  brand: string
  itemGroupId: string | null
  productType: string | null
  googleCategory: string | null
  size: string | null
  /** La foto que se usa todavía tiene el logo de Pircas (Google puede rechazarla). */
  watermarked: boolean
}

export type FeedSkip = { name: string; reason: 'sin foto' | 'sin precio' }

const isMedia = (v: unknown): v is Media => Boolean(v && typeof v === 'object' && 'id' in v)

/** URL absoluta (las fotos en disco vienen como "/api/media/file/…"). */
const absolute = (url: string, siteUrl: string) =>
  /^https?:\/\//i.test(url) ? url : `${siteUrl}${url.startsWith('/') ? '' : '/'}${url}`

/** Foto para Google: sin logo si existe. */
function feedImage(
  media: unknown,
  siteUrl: string,
): { url: string; watermarked: boolean } | null {
  if (!isMedia(media)) return null
  if (media.cleanUrl) return { url: media.cleanUrl, watermarked: false }
  const url = mediaVariant(media, LARGE_VARIANTS)?.url
  return url ? { url: absolute(url, siteUrl), watermarked: Boolean(media.watermarked) } : null
}

/** Texto plano de un campo de texto enriquecido (párrafos separados por un renglón). */
export function plainText(value: unknown): string {
  const blocks: string[] = []
  const text = (n: unknown): string => {
    if (!n || typeof n !== 'object') return ''
    const node = n as { text?: string; children?: unknown[] }
    return typeof node.text === 'string' ? node.text : (node.children ?? []).map(text).join('')
  }
  for (const child of ((value as { root?: { children?: unknown[] } })?.root?.children ??
    []) as unknown[]) {
    const t = text(child).replace(/\s+/g, ' ').trim()
    if (t) blocks.push(t)
  }
  return blocks.join('\n\n')
}

/** Categoría de Google según la categoría de la tienda (texto de la taxonomía de Google). */
export function googleCategoryFor(category: string): string | null {
  const c = category.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  if (/puerta|porton/.test(c)) return 'Hardware > Building Materials > Doors'
  if (/ventan|ventiluz|aireador/.test(c)) return 'Hardware > Building Materials > Windows'
  return null
}

const HAS_MEASURE = /\d+(?:,\d+)?\s*[x×]\s*\d+(?:,\d+)?/i

const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`)

/** Id estable de cada combinación (máx. 50 caracteres, como pide Google). */
const variantId = (base: string, v: Pick<VariantRow, 'measure' | 'option' | 'color'>) =>
  clip(
    [base, slugify(v.measure.replace(/×/g, 'x')), v.color, v.option && slugify(v.option)]
      .filter(Boolean)
      .join('-'),
    50,
  )

export type FeedInput = {
  product: Product
  shop: ShopProduct
  /** Categoría principal › subcategoría, por nombre. */
  categoryPath: string[]
}

export function buildFeedItems(
  inputs: FeedInput[],
  { siteUrl, brand }: { siteUrl: string; brand: string },
): { items: FeedItem[]; skipped: FeedSkip[] } {
  const items: FeedItem[] = []
  const skipped: FeedSkip[] = []
  for (const { product: p, shop, categoryPath } of inputs) {
    const image = feedImage(p.merchantImage, siteUrl) ?? feedImage(p.featuredImage, siteUrl)
    if (!image) {
      skipped.push({ name: p.name, reason: 'sin foto' })
      continue
    }
    const extra = (p.gallery ?? [])
      .map((g) => feedImage(g, siteUrl)?.url)
      .filter((u): u is string => Boolean(u) && u !== image.url)
      .slice(0, 10)
    const base = clip(p.shop?.sku?.trim() || `P${p.id}`, 50)
    const link = `${siteUrl}/productos/${shop.slug}`
    const description = clip(
      plainText(p.description) || p.shortDescription?.trim() || p.name,
      5000,
    )
    const common = {
      description,
      imageLink: image.url,
      additionalImageLinks: extra,
      brand,
      productType: categoryPath.length ? categoryPath.join(' > ') : null,
      googleCategory: categoryPath[0] ? googleCategoryFor(categoryPath[0]) : null,
      watermarked: image.watermarked,
    }
    const price = (variant: VariantRow | null) => {
      const b = selectionPrice(shop, variant, [])
      return b.compareAt && b.compareAt > b.list
        ? { price: b.compareAt, salePrice: b.list }
        : { price: b.list, salePrice: null }
    }
    const rows = shop.variants ?? []
    if (!rows.length) {
      items.push({
        ...common,
        id: base,
        title: clip(p.name, 150),
        link,
        ...price(null),
        availability: shop.availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
        itemGroupId: null,
        size: shop.measure,
      })
      continue
    }
    for (const v of rows) {
      const parts = [p.name]
      if (!HAS_MEASURE.test(p.name)) parts.push(v.measure)
      if (v.option) parts.push(v.option)
      const params = new URLSearchParams({ medida: v.measure })
      if (v.option) params.set('opcion', v.option)
      items.push({
        ...common,
        id: variantId(base, v),
        title: clip(parts.join(' · '), 150),
        link: `${link}?${params.toString()}`,
        ...price(v),
        availability: v.soldOut ? 'out_of_stock' : 'in_stock',
        itemGroupId: rows.length > 1 ? base : null,
        size: clip(v.measure, 100),
      })
    }
  }
  return { items, skipped }
}

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Caracteres de control que rompen el XML.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')

const money = (n: number) => `${n.toFixed(2)} ARS`

export function renderFeedXml(
  items: FeedItem[],
  { title, siteUrl, skipped = [] }: { title: string; siteUrl: string; skipped?: FeedSkip[] },
): string {
  const tag = (name: string, value: string | null | undefined) =>
    value ? `      <g:${name}>${esc(value)}</g:${name}>\n` : ''
  const body = items
    .map(
      (i) =>
        '    <item>\n' +
        tag('id', i.id) +
        `      <title>${esc(i.title)}</title>\n` +
        `      <description>${esc(i.description)}</description>\n` +
        `      <link>${esc(i.link)}</link>\n` +
        tag('image_link', i.imageLink) +
        i.additionalImageLinks.map((u) => tag('additional_image_link', u)).join('') +
        tag('price', money(i.price)) +
        tag('sale_price', i.salePrice ? money(i.salePrice) : null) +
        tag('availability', i.availability) +
        tag('condition', 'new') +
        tag('brand', i.brand) +
        tag('identifier_exists', 'no') +
        tag('item_group_id', i.itemGroupId) +
        tag('product_type', i.productType) +
        tag('google_product_category', i.googleCategory) +
        tag('size', i.size) +
        '    </item>\n',
    )
    .join('')
  const note = skipped.length
    ? `  <!-- No incluidos: ${skipped.length} (${esc(
        skipped
          .map((s) => `${s.name}: ${s.reason}`)
          .join('; ')
          .replace(/--/g, '-'),
      )}) -->\n`
    : ''
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n' +
    '  <channel>\n' +
    `    <title>${esc(title)}</title>\n` +
    `    <link>${esc(siteUrl)}</link>\n` +
    `    <description>${esc(`Productos de ${title}`)}</description>\n` +
    note +
    body +
    '  </channel>\n' +
    '</rss>\n'
  )
}

/** Nombres de la categoría y su categoría principal (de la lista de categorías). */
export function categoryPathFor(
  category: Product['category'],
  all: Map<number, ProductCategory>,
): string[] {
  const c =
    typeof category === 'number' ? all.get(category) : (category as ProductCategory | null)
  if (!c) return []
  const parentId =
    typeof c.parent === 'number' ? c.parent : (c.parent as ProductCategory | null)?.id
  const parent = parentId ? all.get(parentId) : null
  return parent ? [parent.name, c.name] : [c.name]
}
