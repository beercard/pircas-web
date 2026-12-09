/**
 * Aplica la planilla de productos sobre la base (pantalla "Importar planilla" del panel).
 *
 * - Cada producto se identifica por su código (columna A = SKU). Si existe, se actualiza;
 *   si no, se crea. Lo que se edita a mano en el panel y la planilla no trae (fotos extra,
 *   plazo de entrega, destacado) se conserva.
 * - Las categorías y subcategorías se crean solas la primera vez.
 * - Las fotos salen de la columna "Foto": se buscan en "Fotos y archivos" por el campo
 *   "Nombre en la planilla" o por el nombre del archivo (ventana-corrediza-blanca.jpg,
 *   ventana-corrediza-blanca-2.jpg…). Para la primera carga se toman las fotos de los
 *   productos del catálogo anterior (LEGACY_PHOTOS).
 * - Se trabaja por tandas (el panel manda de a 20 filas) para no pasar el tiempo máximo
 *   de una función en Vercel.
 */
import type { Payload, PayloadRequest, Where } from 'payload'

import type { Media, Product, ProductCategory } from '@/payload-types'
import { richText } from '@/seed/helpers'
import { pathFor } from '@/lib/routes'
import { slugify } from '@/lib/slugify'

import { buildProduct, type BuiltProduct } from './build'
import { rowCodes, type ImportRow } from './parse'
import { resolveRelated, type RelatedCandidate } from './related'

/** Contexto de los guardados: la marca de agua se aplica igual (una vez por foto). */
let extraContext: Record<string, unknown> = {}
const ctx = () => ({ disableRevalidate: false, fromImport: true, ...extraContext })

/**
 * Corre `fn` con contexto extra en todos los guardados de la importación (ej: la migración
 * evita la marca de agua y la revalidación, que no tienen sentido durante el build).
 */
export async function withImportContext<T>(
  extra: Record<string, unknown>,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = extraContext
  extraContext = { ...prev, ...extra }
  try {
    return await fn()
  } finally {
    extraContext = prev
  }
}

const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Fotos del catálogo anterior (un producto con todas las medidas) para cada nombre de la
 * columna "Foto". Solo se usan si no hay fotos cargadas con ese nombre.
 */
export const LEGACY_PHOTOS: Record<string, { sku?: string; file?: RegExp; skip?: RegExp }> = {
  'ventana-corrediza-blanca': { sku: 'PIR-VCE-VE' },
  'ventana-celosia': { sku: 'PIR-VCR-CEL' },
  raja: { sku: 'PIR-RAJA-E' },
  'brazo-empuje': { sku: 'PIR-BRAZO-R' },
  'pano-fijo': { sku: 'PIR-PFIJO-R' },
  aireador: { sku: 'PIR-AIRE', skip: /^ventiluz/i },
  ventiluz: { file: /^ventiluz/i },
  balcon: { sku: 'PIR-PBE-VE' },
  'balcon-celosia': { sku: 'PIR-PBR-CEL-VE' },
  'puerta-210-postigo': { sku: 'PIR-P36-210' },
  'puerta-211-postigo': { sku: 'PIR-P36-211' },
  'puerta-212-postigo': { sku: 'PIR-P36-212' },
  'puerta-215': { sku: 'PIR-P36-215' },
  'puerta-312': { sku: 'PIR-P36-312' },
  'puerta-706': { sku: 'PIR-P36-706' },
}

export type ImportOptions = {
  /** Reemplazar las fotos de los productos que ya tienen (por defecto solo se completan). */
  replacePhotos?: boolean
}

export type RowResult = {
  code: string
  name: string
  action: 'created' | 'updated' | 'unchanged' | 'error'
  id?: number
  message?: string
  photo?: 'found' | 'kept' | 'none'
  /** Productos sueltos (uno por medida) que pasaron a ser medidas de este y salieron de la tienda. */
  merged?: number
}

/** El producto de la base para una fila: el de su código o, si no, el de alguna de sus medidas. */
export function currentFor(row: ImportRow, existing: Map<string, Product>): Product | undefined {
  for (const code of rowCodes(row)) {
    const p = existing.get(code.toUpperCase())
    if (p) return p
  }
  return undefined
}

// --- Categorías ---------------------------------------------------------------------------

type CategoryIndex = {
  top: Map<string, ProductCategory>
  child: Map<string, ProductCategory>
  slugs: Set<string>
}

const idOf = (v: unknown): number | null =>
  typeof v === 'number'
    ? v
    : v && typeof v === 'object'
      ? ((v as { id?: number }).id ?? null)
      : null

async function loadCategories(payload: Payload, req: PayloadRequest): Promise<CategoryIndex> {
  const { docs } = await payload.find({
    collection: 'product-categories',
    limit: 1000,
    depth: 0,
    draft: true,
    pagination: false,
    req,
    overrideAccess: true,
  })
  const index: CategoryIndex = { top: new Map(), child: new Map(), slugs: new Set() }
  for (const c of docs) {
    index.slugs.add(c.slug ?? '')
    const parent = idOf(c.parent)
    if (parent) index.child.set(`${parent}|${fold(c.name)}`, c)
    else index.top.set(fold(c.name), c)
  }
  return index
}

const uniqueSlug = (base: string, taken: Set<string>) => {
  let s = base || 'categoria'
  for (let i = 2; taken.has(s); i++) s = `${base}-${i}`
  taken.add(s)
  return s
}

/** Categoría (y subcategoría) de la fila; las crea publicadas si no existen. */
async function ensureCategory(
  payload: Payload,
  req: PayloadRequest,
  index: CategoryIndex,
  row: Pick<ImportRow, 'category' | 'subcategory'>,
  order: { value: number },
): Promise<number> {
  let top = index.top.get(fold(row.category))
  if (!top) {
    top = await payload.create({
      collection: 'product-categories',
      data: {
        name: row.category.trim(),
        slug: uniqueSlug(slugify(row.category), index.slugs),
        order: order.value++,
        _status: 'published',
      },
      req,
      overrideAccess: true,
      context: ctx(),
    })
    index.top.set(fold(row.category), top)
  } else if (top._status !== 'published') {
    top = await payload.update({
      collection: 'product-categories',
      id: top.id,
      data: { _status: 'published' },
      req,
      overrideAccess: true,
      context: ctx(),
    })
    index.top.set(fold(row.category), top)
  }
  if (!row.subcategory?.trim()) return top.id
  const key = `${top.id}|${fold(row.subcategory)}`
  let child = index.child.get(key)
  if (!child) {
    child = await payload.create({
      collection: 'product-categories',
      data: {
        name: row.subcategory.trim(),
        parent: top.id,
        // Subcategorías con el mismo nombre en distintas categorías (Modena, Con vidrio…).
        slug: uniqueSlug(`${top.slug}-${slugify(row.subcategory)}`, index.slugs),
        order: order.value++,
        _status: 'published',
      },
      req,
      overrideAccess: true,
      context: ctx(),
    })
    index.child.set(key, child)
  } else if (child._status !== 'published') {
    child = await payload.update({
      collection: 'product-categories',
      id: child.id,
      data: { _status: 'published' },
      req,
      overrideAccess: true,
      context: ctx(),
    })
    index.child.set(key, child)
  }
  return child.id
}

// --- Fotos --------------------------------------------------------------------------------

const keyPattern = (key: string) =>
  new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:-(\\d+))?(?:\\.[a-z0-9]+)?$`, 'i')

/** Fotos para un nombre de la columna "Foto": [principal, ...galería]. */
export async function photosForKey(
  payload: Payload,
  req: PayloadRequest,
  rawKey: string,
  cache: Map<string, number[]>,
): Promise<number[]> {
  const key = slugify(rawKey)
  if (!key) return []
  if (cache.has(key)) return cache.get(key)!
  const pattern = keyPattern(key)
  const rank = (name: string) => Number(name.match(pattern)?.[1] ?? 1)

  // 1) Cargadas con ese nombre (campo "Nombre en la planilla" o nombre del archivo).
  const { docs } = await payload.find({
    collection: 'media',
    where: {
      or: [
        { importKey: { equals: key } },
        { importKey: { like: `${key}-` } },
        { filename: { like: key } },
      ],
    },
    limit: 100,
    depth: 0,
    pagination: false,
    req,
    overrideAccess: true,
  })
  const named = docs
    .map((m) => {
      const k = m.importKey && pattern.test(m.importKey) ? m.importKey : null
      const f =
        !k && m.filename && pattern.test(slugify(m.filename.replace(/\.[a-z0-9]+$/i, '')))
          ? m.filename
          : null
      const label = k ?? (f ? slugify(f.replace(/\.[a-z0-9]+$/i, '')) : null)
      return label ? { id: m.id, rank: rank(label) } : null
    })
    .filter((m): m is { id: number; rank: number } => m !== null && m.rank >= 1)
    .sort((a, b) => a.rank - b.rank || a.id - b.id)
  if (named.length) {
    const ids = named.map((m) => m.id)
    cache.set(key, ids)
    return ids
  }

  // 2) Primera carga: las fotos del producto del catálogo anterior.
  const legacy = LEGACY_PHOTOS[key]
  let ids: number[] = []
  if (legacy?.sku) {
    const { docs: old } = await payload.find({
      collection: 'products',
      where: { 'shop.sku': { equals: legacy.sku } },
      limit: 1,
      depth: 1,
      draft: true,
      req,
      overrideAccess: true,
    })
    const p = old[0]
    if (p) {
      const media = [p.featuredImage, ...(p.gallery ?? [])].filter(
        (m): m is Media => typeof m === 'object' && m !== null,
      )
      ids = media.filter((m) => !legacy.skip?.test(m.filename ?? '')).map((m) => m.id)
    }
  } else if (legacy?.file) {
    const { docs: files } = await payload.find({
      collection: 'media',
      limit: 500,
      depth: 0,
      pagination: false,
      req,
      overrideAccess: true,
    })
    ids = files.filter((m) => legacy.file!.test(m.filename ?? '')).map((m) => m.id)
  }
  ids = [...new Set(ids)]
  // Quedan anotadas con el nombre de la planilla: la próxima vez se encuentran directo.
  for (const [i, id] of ids.entries()) {
    await payload.update({
      collection: 'media',
      id,
      data: { importKey: i === 0 ? key : `${key}-${i + 1}` },
      req,
      overrideAccess: true,
      context: { disableRevalidate: true },
    })
  }
  cache.set(key, ids)
  return ids
}

// --- Productos ----------------------------------------------------------------------------

type LineIndex = Map<string, number>

async function loadLines(payload: Payload, req: PayloadRequest): Promise<LineIndex> {
  const { docs } = await payload.find({
    collection: 'product-lines',
    limit: 100,
    depth: 0,
    draft: true,
    pagination: false,
    req,
    overrideAccess: true,
  })
  return new Map(docs.map((l) => [l.slug ?? '', l.id]))
}

/** Productos por código (incluye borradores y despublicados). */
export async function productsByCode(
  payload: Payload,
  req: PayloadRequest,
  codes?: string[],
): Promise<Map<string, Product>> {
  const where: Where = codes ? { 'shop.sku': { in: codes } } : { 'shop.sku': { exists: true } }
  const { docs } = await payload.find({
    collection: 'products',
    where,
    limit: 2000,
    depth: 0,
    draft: true,
    pagination: false,
    req,
    overrideAccess: true,
  })
  const map = new Map<string, Product>()
  for (const p of docs) {
    const sku = p.shop?.sku?.trim().toUpperCase()
    if (sku && !map.has(sku)) map.set(sku, p)
  }
  return map
}

/** Texto plano de un campo de texto enriquecido (para comparar descripciones). */
export function richTextPlain(value: unknown): string {
  const out: string[] = []
  const walk = (n: unknown) => {
    if (!n || typeof n !== 'object') return
    const node = n as { text?: string; children?: unknown[]; type?: string }
    if (typeof node.text === 'string') out.push(node.text)
    node.children?.forEach(walk)
    if (node.type === 'paragraph') out.push('\n\n')
  }
  walk((value as { root?: unknown })?.root)
  return out
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

type Desired = {
  name: string
  shortDescription: string | null
  description: ReturnType<typeof richText> | null
  category: number
  line?: number
  order: number
  shop: BuiltProduct['shop']
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** ¿El producto ya tiene exactamente lo que trae la planilla? */
export function isUnchanged(p: Product, d: Desired): boolean {
  const s = p.shop ?? {}
  const pick = <T extends object>(list: T[] | null | undefined, keys: (keyof T)[]) =>
    (list ?? []).map((x) => Object.fromEntries(keys.map((k) => [k, x[k] ?? null])))
  return (
    p._status === 'published' &&
    p.name === d.name &&
    (p.shortDescription || null) === d.shortDescription &&
    idOf(p.category) === d.category &&
    (d.line === undefined || idOf(p.line) === d.line) &&
    (p.order ?? 0) === d.order &&
    richTextPlain(p.description) === (d.description ? richTextPlain(d.description) : '') &&
    Boolean(s.enabled) === d.shop.enabled &&
    (s.price ?? null) === d.shop.price &&
    (s.salePrice ?? null) === null &&
    (s.measure ?? null) === d.shop.measure &&
    sameJson([...(s.colors ?? [])].sort(), [...d.shop.colors].sort()) &&
    sameJson(
      pick(s.variants, ['measure', 'option', 'price', 'availability']),
      pick(d.shop.variants, ['measure', 'option', 'price', 'availability']),
    ) &&
    (s.sku ?? null) === d.shop.sku &&
    (s.optionLabel ?? null) === d.shop.optionLabel &&
    sameJson(pick(s.choices, ['label', 'values']), d.shop.choices) &&
    sameJson(pick(s.accessories, ['kind', 'price']), d.shop.accessories) &&
    (s.transferDiscount ?? null) === d.shop.transferDiscount &&
    (s.availability ?? null) === d.shop.availability
  )
}

export type ImportSession = {
  categories: CategoryIndex
  lines: LineIndex
  photos: Map<string, number[]>
  order: { value: number }
}

export async function startSession(payload: Payload, req: PayloadRequest): Promise<ImportSession> {
  const [categories, lines] = await Promise.all([
    loadCategories(payload, req),
    loadLines(payload, req),
  ])
  // Las categorías nuevas van después de las que ya existen, en el orden de la planilla.
  const orders = [...categories.top.values(), ...categories.child.values()].map((c) => c.order ?? 0)
  return { categories, lines, photos: new Map(), order: { value: Math.max(0, ...orders) + 1 } }
}

/** Crea o actualiza los productos de una tanda de filas. */
export async function upsertRows(
  payload: Payload,
  req: PayloadRequest,
  rows: ImportRow[],
  options: ImportOptions = {},
  session?: ImportSession,
): Promise<RowResult[]> {
  const s = session ?? (await startSession(payload, req))
  const existing = await productsByCode(payload, req, rows.flatMap(rowCodes))
  const results: RowResult[] = []

  for (const row of rows) {
    const built = buildProduct(row)
    try {
      const category = await ensureCategory(payload, req, s.categories, row, s.order)
      const line = built.line ? s.lines.get(built.line) : undefined
      const current = currentFor(row, existing)
      // Las otras medidas que estaban cargadas como productos sueltos: salen de la tienda.
      const superseded = rowCodes(row)
        .map((c) => existing.get(c.toUpperCase()))
        .filter(
          (p, i, list): p is Product =>
            Boolean(p) && p!.id !== current?.id && list.findIndex((x) => x?.id === p!.id) === i,
        )
        .filter((p) => p.shop?.enabled || p._status === 'published')
      const desired: Desired = {
        name: built.name,
        shortDescription: built.shortDescription || null,
        // Sin descripción en la planilla: se conserva la que tenga el producto.
        description: built.paragraphs.length ? richText(built.paragraphs) : null,
        category,
        ...(line ? { line } : {}),
        order: row.row,
        shop: built.shop,
      }
      if (!built.paragraphs.length && current)
        desired.description = (current.description as Desired['description']) ?? null

      // Fotos: se completan si faltan; se reemplazan solo si se pide.
      let photo: RowResult['photo'] = 'none'
      let images: { featuredImage?: number | null; gallery?: number[] } = {}
      const hasPhoto = Boolean(current && idOf(current.featuredImage))
      if (hasPhoto && !options.replacePhotos) photo = 'kept'
      else if (row.photo && row.hasPhoto) {
        const ids = await photosForKey(payload, req, row.photo, s.photos)
        if (ids.length) {
          images = { featuredImage: ids[0], gallery: ids.slice(1, 13) }
          photo = 'found'
        } else if (hasPhoto) photo = 'kept'
      } else if (hasPhoto) photo = 'kept'

      if (current && !images.featuredImage && !superseded.length && isUnchanged(current, desired)) {
        results.push({ code: row.code, name: row.name, action: 'unchanged', id: current.id, photo })
        continue
      }

      // Un producto suelto que pasa a reunir varias medidas cambia de nombre: la URL también
      // ("puerta-0-70-x-2-00-modelo-103" → "puerta-modelo-103").
      const renamed =
        current && row.sizes && current.name !== built.name ? slugify(built.name) : null
      const data = {
        ...(renamed ? { slug: await freeSlug(payload, req, renamed, current!.id) } : {}),
        name: desired.name,
        shortDescription: desired.shortDescription,
        ...(desired.description ? { description: desired.description } : {}),
        category: desired.category,
        ...(desired.line ? { line: desired.line } : {}),
        order: desired.order,
        ...images,
        shop: {
          ...(current?.shop ?? {}),
          ...built.shop,
          // Cuotas y plazo: los generales de la tienda, salvo que se hayan cargado a mano.
          installments: current?.shop?.installments ?? null,
          deliveryTime: current?.shop?.deliveryTime ?? null,
        },
        _status: 'published' as const,
      }
      const doc = current
        ? await payload.update({
            collection: 'products',
            id: current.id,
            data,
            req,
            overrideAccess: true,
            context: ctx(),
          })
        : await payload.create({
            collection: 'products',
            data: { ...data, slug: slugify(built.name) },
            req,
            overrideAccess: true,
            context: ctx(),
          })
      if (superseded.length)
        await hideProducts(
          payload,
          req,
          superseded.map((p) => p.id),
        )
      // Las direcciones viejas (una por ancho, o la del nombre anterior) llevan al producto.
      const oldSlugs = [
        ...superseded.map((p) => p.slug),
        ...(renamed && current?.slug && current.slug !== doc.slug ? [current.slug] : []),
      ].filter((x): x is string => Boolean(x) && x !== doc.slug)
      for (const old of oldSlugs) await redirectTo(payload, req, old, doc.id)
      results.push({
        code: row.code,
        name: row.name,
        action: current ? 'updated' : 'created',
        id: doc.id,
        photo,
        message: built.warnings.join(' ') || undefined,
        ...(superseded.length ? { merged: superseded.length } : {}),
      })
    } catch (err) {
      payload.logger.error({ err, code: row.code }, 'import: no se pudo guardar el producto')
      results.push({
        code: row.code,
        name: row.name,
        action: 'error',
        message: err instanceof Error ? err.message : 'Error al guardar.',
      })
    }
  }
  return results
}

/** Redirección permanente de /productos/<slug viejo> al producto (la crea o la corrige). */
async function redirectTo(
  payload: Payload,
  req: PayloadRequest,
  oldSlug: string,
  productId: number,
): Promise<void> {
  const from = pathFor('products', oldSlug)
  try {
    const { docs } = await payload.find({
      collection: 'redirects',
      where: { from: { equals: from } },
      limit: 1,
      depth: 0,
      req,
      overrideAccess: true,
    })
    const data = {
      from,
      to: {
        type: 'reference' as const,
        reference: { relationTo: 'products' as const, value: productId },
      },
      type: '301' as const,
    }
    if (docs[0])
      await payload.update({
        collection: 'redirects',
        id: docs[0].id,
        data,
        req,
        overrideAccess: true,
        context: ctx(),
      })
    else
      await payload.create({
        collection: 'redirects',
        data,
        req,
        overrideAccess: true,
        context: ctx(),
      })
  } catch (err) {
    payload.logger.warn({ err, from }, 'import: no se pudo crear la redirección')
  }
}

/** Slug libre (si otro producto ya lo usa, se le agrega -2, -3…). */
async function freeSlug(
  payload: Payload,
  req: PayloadRequest,
  base: string,
  selfId: number,
): Promise<string> {
  const { docs } = await payload.find({
    collection: 'products',
    where: { slug: { like: base } },
    limit: 200,
    depth: 0,
    draft: true,
    pagination: false,
    req,
    overrideAccess: true,
    select: { slug: true },
  })
  const taken = new Set(docs.filter((d) => d.id !== selfId).map((d) => d.slug))
  let slug = base
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`
  return slug
}

/** Candidatos para "También te puede interesar" (todos los productos de la planilla). */
export function relatedCandidates(rows: ImportRow[]): RelatedCandidate[] {
  return rows.map((r) => ({
    code: r.code,
    name: r.name,
    category: r.category,
    subcategory: r.subcategory,
    summary: buildProduct(r).paragraphs[0],
  }))
}

/**
 * Completa "También te puede interesar" de una tanda de filas. `all` = todas las filas de la
 * planilla (para buscar los productos afines entre ellas).
 */
export async function linkRelated(
  payload: Payload,
  req: PayloadRequest,
  rows: ImportRow[],
  all: ImportRow[],
): Promise<number> {
  const candidates = relatedCandidates(all)
  const byCode = new Map(candidates.map((c) => [c.code, c]))
  const wanted = new Map(
    rows.map((r) => [r.code, resolveRelated(byCode.get(r.code)!, r.related, candidates)]),
  )
  const codes = [...new Set([...wanted.keys(), ...[...wanted.values()].flat()])]
  const products = await productsByCode(payload, req, codes)
  let updated = 0
  for (const [code, relatedCodes] of wanted) {
    const p = products.get(code.toUpperCase())
    if (!p) continue
    const ids = relatedCodes
      .map((c) => products.get(c.toUpperCase()))
      .filter((x): x is Product => Boolean(x && x.shop?.enabled))
      .map((x) => x.id)
    const now = (p.relatedProducts ?? []).map(idOf)
    if (sameJson(now, ids)) continue
    await payload.update({
      collection: 'products',
      id: p.id,
      data: { relatedProducts: ids },
      req,
      overrideAccess: true,
      context: ctx(),
    })
    updated++
  }
  return updated
}

/** Productos de la tienda que no están en la planilla (para sacarlos). */
export async function missingFromSheet(
  payload: Payload,
  req: PayloadRequest,
  codes: string[],
): Promise<Pick<Product, 'id' | 'name'>[]> {
  const keep = new Set(codes.map((c) => c.toUpperCase()))
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ 'shop.enabled': { equals: true } }, { _status: { equals: 'published' } }] },
    limit: 2000,
    depth: 0,
    pagination: false,
    req,
    overrideAccess: true,
  })
  return docs
    .filter((p) => !keep.has(p.shop?.sku?.trim().toUpperCase() ?? ''))
    .map((p) => ({ id: p.id, name: p.name }))
}

/** Saca de la tienda (despublica) los productos indicados. Se pueden volver a publicar. */
export async function hideProducts(
  payload: Payload,
  req: PayloadRequest,
  ids: number[],
): Promise<number> {
  let n = 0
  for (const id of ids) {
    await payload.update({
      collection: 'products',
      id,
      data: { shop: { enabled: false }, _status: 'draft' },
      req,
      overrideAccess: true,
      context: ctx(),
    })
    n++
  }
  return n
}

/** Vista previa: qué haría la importación con cada fila (sin guardar nada). */
export async function previewRows(
  payload: Payload,
  req: PayloadRequest,
  rows: ImportRow[],
): Promise<{
  create: string[]
  update: string[]
  noPrice: string[]
  warnings: string[]
  /** Productos con varias medidas: "Puerta modelo 103: 3 medidas (0,70, 0,80 y 0,90)". */
  grouped: string[]
}> {
  const existing = await productsByCode(payload, req)
  const create: string[] = []
  const update: string[] = []
  const noPrice: string[] = []
  const warnings: string[] = []
  const grouped: string[] = []
  for (const row of rows) {
    const built = buildProduct(row)
    ;(currentFor(row, existing) ? update : create).push(row.code)
    if (row.sizes && row.sizes.length > 1) {
      const widths = row.sizes.map((s) => s.measure.split(' x ')[0])
      const list = `${widths.slice(0, -1).join(', ')} y ${widths.at(-1)}`
      grouped.push(`${row.name}: ${row.sizes.length} medidas (${list})`)
    }
    if (!built.sellable) noPrice.push(row.code)
    warnings.push(...built.warnings.filter((w) => !w.includes('sin precio')))
  }
  return { create, update, noPrice, warnings, grouped }
}
