import type { PopulateType, Where } from 'payload'
import { cache } from 'react'

import type { Product, ProductCategory, ProductLine, ProductsSelect } from '@/payload-types'
import { collectionTag } from '@/lib/cache-tags'

import { cachedQuery, readOptions } from './client'

const PRODUCT_TAGS = [
  collectionTag('products'),
  collectionTag('product-lines'),
  collectionTag('product-categories'),
]

/**
 * Campos que usan los listados (menú, tienda, buscador, tarjetas, sugerencias). El menú lee el
 * catálogo entero: sin las descripciones largas, galerías ni fichas, cada lectura trae mucho
 * menos de la base (que cobra o corta por datos transferidos). La ficha usa getProductBySlug.
 */
const PRODUCT_LIST_SELECT = {
  name: true,
  slug: true,
  shortDescription: true,
  featuredImage: true,
  category: true,
  line: true,
  audience: true,
  benefits: true,
  shop: {
    enabled: true,
    price: true,
    salePrice: true,
    sku: true,
    measure: true,
    colors: true,
    variants: true,
    optionLabel: true,
    // Subcampos explícitos: con `choices: true` Payload devuelve las opciones sin sus valores.
    choices: { label: true, values: true },
    accessories: true,
    transferDiscount: true,
    installments: true,
    availability: true,
    deliveryTime: true,
  },
  featured: true,
  order: true,
  updatedAt: true,
  createdAt: true,
} satisfies ProductsSelect

/** De la foto y la línea, solo lo que muestran las tarjetas. */
export const PRODUCT_LIST_POPULATE = {
  media: {
    alt: true,
    filename: true,
    prefix: true,
    // Subcarpeta del archivo en Blob: sin este dato la dirección de la foto sale incompleta (404).
    _objectKey: true,
    url: true,
    mimeType: true,
    filesize: true,
    width: true,
    height: true,
    focalX: true,
    focalY: true,
    sizes: { card: true, mobile: true, tablet: true, desktop: true },
  },
  'product-lines': { name: true, slug: true },
} satisfies PopulateType

export const getProductLines = cache(async (ids?: number[]): Promise<ProductLine[]> =>
  cachedQuery(
    ['lines', JSON.stringify(ids ?? [])],
    [collectionTag('product-lines')],
    async ({ payload, draft }) => {
      const { docs } = await payload.find({
        collection: 'product-lines',
        where: ids?.length ? { id: { in: ids } } : undefined,
        sort: 'order',
        depth: 1,
        limit: 100,
        ...readOptions(draft),
      })
      return docs
    },
  ),
)

export const getProductLineBySlug = cache(async (slug: string): Promise<ProductLine | null> =>
  cachedQuery(['line', slug], [collectionTag('product-lines')], async ({ payload, draft }) => {
    const { docs } = await payload.find({
      collection: 'product-lines',
      where: { slug: { equals: slug } },
      depth: 2,
      limit: 1,
      ...readOptions(draft),
    })
    return docs[0] ?? null
  }),
)

export const getProductCategories = cache(async (ids?: number[]): Promise<ProductCategory[]> =>
  cachedQuery(
    ['categories', JSON.stringify(ids ?? [])],
    [collectionTag('product-categories')],
    async ({ payload, draft }) => {
      const { docs } = await payload.find({
        collection: 'product-categories',
        where: ids?.length ? { id: { in: ids } } : undefined,
        sort: 'order',
        depth: 1,
        // Dos niveles (categoría → subcategorías): son varias decenas.
        limit: 300,
        ...readOptions(draft),
      })
      return docs
    },
  ),
)

/** Id de la categoría principal (null si es principal). */
export const parentCategoryId = (c: { parent?: unknown }): number | null =>
  typeof c.parent === 'number'
    ? c.parent
    : c.parent && typeof c.parent === 'object' && 'id' in c.parent
      ? (c.parent as { id: number }).id
      : null

export type ProductFilters = {
  category?: string // slug
  line?: string // slug
  search?: string
  featured?: boolean
  /** Solo los que se venden en la tienda online. */
  shop?: boolean
  categoryId?: number
  /** Una categoría y sus subcategorías. */
  categoryIds?: number[]
  lineId?: number
  ids?: number[]
  excludeId?: number
  limit?: number
  /** Con todos los campos (descripción, galería…): pesa mucho más, solo para el feed de Google. */
  full?: boolean
}

export const getProducts = cache(async (filters: ProductFilters = {}): Promise<Product[]> =>
  cachedQuery(['products', JSON.stringify(filters)], PRODUCT_TAGS, async ({ payload, draft }) => {
    const and: Where[] = []
    if (filters.category) and.push({ 'category.slug': { equals: filters.category } })
    if (filters.line) and.push({ 'line.slug': { equals: filters.line } })
    if (filters.categoryId) and.push({ category: { equals: filters.categoryId } })
    if (filters.categoryIds?.length) and.push({ category: { in: filters.categoryIds } })
    if (filters.lineId) and.push({ line: { equals: filters.lineId } })
    if (filters.featured) and.push({ featured: { equals: true } })
    if (filters.shop) and.push({ 'shop.enabled': { equals: true } })
    if (filters.ids?.length) and.push({ id: { in: filters.ids } })
    if (filters.excludeId) and.push({ id: { not_equals: filters.excludeId } })
    if (filters.search) {
      and.push({
        or: [{ name: { like: filters.search } }, { shortDescription: { like: filters.search } }],
      })
    }
    const { docs } = await payload.find({
      collection: 'products',
      where: and.length ? { and } : undefined,
      sort: 'order',
      depth: 1,
      limit: filters.limit ?? 100,
      ...(filters.full ? {} : { select: PRODUCT_LIST_SELECT, populate: PRODUCT_LIST_POPULATE }),
      ...readOptions(draft),
    })
    return docs
  }),
)

/**
 * Categorías que tienen al menos un producto publicado (directo o en una subcategoría).
 * Sirve para no mostrar mosaicos ni enlaces a categorías vacías.
 */
export const getUsedCategoryIds = cache(async (shopOnly = false): Promise<Set<number>> => {
  const ids = await cachedQuery(
    ['used-categories', String(shopOnly)],
    PRODUCT_TAGS,
    async ({ payload, draft }) => {
      const { docs } = await payload.find({
        collection: 'products',
        // Con la tienda abierta, solo cuentan los productos a la venta.
        where: shopOnly ? { 'shop.enabled': { equals: true } } : undefined,
        depth: 0,
        limit: 5000,
        pagination: false,
        select: { category: true },
        ...readOptions(draft),
      })
      return [
        ...new Set(docs.map((p) => (typeof p.category === 'object' ? p.category?.id : p.category))),
      ].filter((id): id is number => typeof id === 'number')
    },
  )
  return new Set(ids)
})

export const getProductBySlug = cache(async (slug: string): Promise<Product | null> =>
  cachedQuery(['product', slug], PRODUCT_TAGS, async ({ payload, draft }) => {
    const { docs } = await payload.find({
      collection: 'products',
      where: { slug: { equals: slug } },
      depth: 2,
      limit: 1,
      ...readOptions(draft),
    })
    return docs[0] ?? null
  }),
)
