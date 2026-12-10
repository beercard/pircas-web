/**
 * Datos de la tienda para agentes de IA (llms.txt, páginas en Markdown, servidor MCP y
 * herramientas WebMCP del navegador). Una sola fuente: los mismos productos, precios y datos
 * del negocio que ve una persona en el sitio. Solo lectura.
 */
import type { Product, SiteSetting } from '@/payload-types'
import { getProductBySlug, getProductCategories, getProducts } from '@/lib/data/catalog'
import { getSeoDefaults, getSiteSettings } from '@/lib/data/globals'
import { absoluteUrl, getSiteUrl, pathFor, ROUTES } from '@/lib/routes'
import { getShopConfig, toShopProduct, type ShopProduct } from '@/lib/shop/config'
import { plainText } from '@/lib/shop/merchant-feed'
import { AVAILABILITY } from '@/lib/shop/options'
import { formatPrice } from '@/lib/shop/pricing'
import { matchesSearch } from '@/lib/shop/search'
import { selectionPrice } from '@/lib/shop/selection'

export const LEGAL_PATHS = {
  terms: '/terminos-y-condiciones',
  privacy: '/privacidad',
} as const

export type AgentProduct = {
  name: string
  url: string
  category: string | null
  price: string
  cashPrice: string
  installments: string
  measure: string | null
  availability: string
}

const categoryName = (p: Product) =>
  p.category && typeof p.category === 'object' ? p.category.name : null

const availabilityLabel = (a: ShopProduct['availability'], partial = false) =>
  partial
    ? 'Stock en algunas medidas'
    : (AVAILABILITY.find((x) => x.value === a)?.label ?? 'Disponible')

function summary(p: Product, s: ShopProduct): AgentProduct {
  const b = s.price
  return {
    name: p.name,
    url: absoluteUrl(pathFor('products', s.slug)),
    category: categoryName(p),
    price: `${s.priceVaries ? 'desde ' : ''}${formatPrice(b.list)}`,
    cashPrice: formatPrice(b.transfer),
    installments: `${b.installments} cuotas sin interés de ${formatPrice(b.installmentAmount)}`,
    measure: s.measure ?? (s.measureCount > 1 ? `${s.measureCount} medidas` : null),
    availability: availabilityLabel(s.availability, s.partialStock),
  }
}

async function shopProducts(): Promise<{ product: Product; shop: ShopProduct }[]> {
  const [config, docs] = await Promise.all([
    getShopConfig(),
    getProducts({ shop: true, limit: 2000 }),
  ])
  if (!config.enabled) return []
  return docs.flatMap((product) => {
    const shop = toShopProduct(product, config)
    return shop ? [{ product, shop }] : []
  })
}

/** Productos que coinciden con el texto (y la categoría, si se indica). */
export async function searchProducts(
  query = '',
  { category, limit = 20 }: { category?: string; limit?: number } = {},
): Promise<{ total: number; results: AgentProduct[] }> {
  const q = query.trim().slice(0, 80)
  const cat = category?.trim().toLowerCase()
  const all = await shopProducts()
  const found = all.filter(({ product: p }) => {
    const c = p.category && typeof p.category === 'object' ? p.category : null
    if (cat && c && ![c.name, c.slug].some((v) => v?.toLowerCase().includes(cat))) return false
    if (cat && !c) return false
    return !q || matchesSearch(q, [p.name, c?.name, p.shortDescription])
  })
  return {
    total: found.length,
    results: found
      .slice(0, Math.max(1, Math.min(limit, 50)))
      .map((x) => summary(x.product, x.shop)),
  }
}

/** Categorías con productos a la venta. */
export async function listCategories(): Promise<
  { name: string; url: string; products: number; parent: string | null }[]
> {
  const [cats, all] = await Promise.all([getProductCategories(), shopProducts()])
  const count = new Map<number, number>()
  for (const { product } of all) {
    const c = product.category && typeof product.category === 'object' ? product.category : null
    if (!c) continue
    count.set(c.id, (count.get(c.id) ?? 0) + 1)
    const parent = typeof c.parent === 'number' ? c.parent : c.parent?.id
    if (parent) count.set(parent, (count.get(parent) ?? 0) + 1)
  }
  const byId = new Map(cats.map((c) => [c.id, c]))
  return cats
    .filter((c) => count.get(c.id))
    .map((c) => {
      const parentId = typeof c.parent === 'number' ? c.parent : c.parent?.id
      return {
        name: c.name,
        url: absoluteUrl(`${ROUTES.shop}?categoria=${c.slug}`),
        products: count.get(c.id) ?? 0,
        parent: parentId ? (byId.get(parentId)?.name ?? null) : null,
      }
    })
}

export type AgentProductDetail = AgentProduct & {
  description: string
  options: { measure: string; option: string | null; price: string; availability: string }[]
  choices: { label: string; values: string[] }[]
  accessories: { name: string; price: string }[]
}

/** Ficha completa de un producto (por su slug, el final de la URL). */
export async function productDetail(slug: string): Promise<AgentProductDetail | null> {
  const [config, product] = await Promise.all([getShopConfig(), getProductBySlug(slug)])
  if (!product) return null
  const shop = toShopProduct(product, config, { full: true })
  if (!shop || !config.enabled) return null
  return {
    ...summary(product, shop),
    description: plainText(product.description) || product.shortDescription || '',
    options: (shop.variants ?? []).map((v) => ({
      measure: v.measure,
      option: v.option,
      price: formatPrice(selectionPrice(shop, v, []).list),
      availability: v.soldOut
        ? 'Sin stock'
        : availabilityLabel(v.availability ?? shop.availability),
    })),
    choices: shop.choices,
    accessories: shop.accessories.map((a) => ({ name: a.label, price: formatPrice(a.net) })),
  }
}

export type BusinessInfo = {
  name: string
  description: string
  url: string
  phone: string | null
  whatsapp: string | null
  email: string | null
  address: string | null
  branches: string[]
  hours: string[]
  coverage: string | null
  payments: string
  pages: Record<string, string>
}

const fullAddress = (a: SiteSetting['address']) =>
  a?.street ? [a.street, a.city, a.region].filter(Boolean).join(', ') : null

export async function businessInfo(): Promise<BusinessInfo> {
  const [s, seo, config] = await Promise.all([getSiteSettings(), getSeoDefaults(), getShopConfig()])
  const r = config.rules
  return {
    name: s.brandName,
    description: seo.defaultDescription ?? '',
    url: getSiteUrl(),
    phone: s.phone ?? null,
    whatsapp: s.whatsapp?.number ? `https://wa.me/${s.whatsapp.number}` : null,
    email: s.email ?? null,
    address: fullAddress(s.address),
    branches: (s.branches ?? []).map((b) =>
      [b.street, b.city, b.region].filter(Boolean).join(', '),
    ),
    hours: (s.workingHours ?? []).map((h) => `${h.days}: ${h.hours}`),
    coverage: s.coverageArea ?? null,
    payments: `Precios finales con IVA. Hasta ${r.installments} cuotas sin interés con tarjeta; ${r.transferDiscount}% de descuento pagando en efectivo${r.discountOnTransfer ? ' o transferencia' : ''}.`,
    pages: {
      Tienda: absoluteUrl(ROUTES.shop),
      Productos: absoluteUrl(ROUTES.products),
      'Trabajos hechos': absoluteUrl(ROUTES.projects),
      Nosotros: absoluteUrl(ROUTES.about),
      Contacto: absoluteUrl(ROUTES.contact),
      'Pedir presupuesto': absoluteUrl(ROUTES.quote),
      'Seguir un pedido': absoluteUrl(ROUTES.tracking),
      'Términos y condiciones': absoluteUrl(LEGAL_PATHS.terms),
      Privacidad: absoluteUrl(LEGAL_PATHS.privacy),
    },
  }
}

// --- Markdown ---------------------------------------------------------------------------

const productLine = (p: AgentProduct) =>
  `- [${p.name}](${p.url}) — ${p.price} (${p.cashPrice} en efectivo)${p.measure ? ` · ${p.measure}` : ''} · ${p.availability}`

function businessMarkdown(b: BusinessInfo): string {
  const lines = [
    b.address && `- Dirección: ${b.address}`,
    ...b.branches.map((x) => `- Sucursal: ${x}`),
    b.phone && `- Teléfono: ${b.phone}`,
    b.whatsapp && `- WhatsApp: ${b.whatsapp}`,
    b.email && `- Email: ${b.email}`,
    ...b.hours.map((h) => `- Horario: ${h}`),
    b.coverage && `- Zona: ${b.coverage}`,
    `- Pagos: ${b.payments}`,
  ].filter(Boolean)
  return lines.join('\n')
}

/** Página de inicio en Markdown (para agentes que piden Accept: text/markdown). */
export async function homeMarkdown(): Promise<string> {
  const [b, cats, featured] = await Promise.all([
    businessInfo(),
    listCategories(),
    searchProducts('', { limit: 12 }),
  ])
  return [
    `# ${b.name}`,
    '',
    b.description,
    '',
    '## Contacto',
    '',
    businessMarkdown(b),
    '',
    '## Categorías de la tienda',
    '',
    ...cats
      .filter((c) => !c.parent)
      .map((c) => `- [${c.name}](${c.url}) (${c.products} productos)`),
    '',
    `## Productos (${featured.total} a la venta)`,
    '',
    ...featured.results.map(productLine),
    '',
    `Catálogo completo: ${absoluteUrl(ROUTES.shop)} · En Markdown: ${absoluteUrl('/llms.txt')}`,
    '',
    '## Páginas',
    '',
    ...Object.entries(b.pages).map(([k, v]) => `- [${k}](${v})`),
    '',
  ].join('\n')
}

/** Tienda (o una categoría) en Markdown. */
export async function catalogMarkdown(category?: string): Promise<string> {
  const { total, results } = await searchProducts('', { category, limit: 50 })
  const all = total > 50 ? (await searchProducts('', { category, limit: 2000 })).results : results
  return [
    `# Tienda${category ? ` · ${category}` : ''}`,
    '',
    `${total} productos. Precios finales con IVA; el precio en efectivo tiene descuento.`,
    '',
    ...all.map(productLine),
    '',
  ].join('\n')
}

/** Ficha de producto en Markdown. */
export async function productMarkdown(slug: string): Promise<string | null> {
  const p = await productDetail(slug)
  if (!p) return null
  return [
    `# ${p.name}`,
    '',
    `- Precio: ${p.price} · ${p.installments}`,
    `- En efectivo: ${p.cashPrice}`,
    p.measure && `- Medida: ${p.measure}`,
    `- Disponibilidad: ${p.availability}`,
    p.category && `- Categoría: ${p.category}`,
    `- Comprar: ${p.url}`,
    '',
    ...(p.options.length
      ? [
          '## Medidas y precios',
          '',
          ...p.options.map(
            (o) =>
              `- ${o.measure}${o.option ? ` · ${o.option}` : ''}: ${o.price} (${o.availability})`,
          ),
          '',
        ]
      : []),
    ...(p.choices.length
      ? [
          '## Opciones sin cargo',
          '',
          ...p.choices.map((c) => `- ${c.label}: ${c.values.join(' / ')}`),
          '',
        ]
      : []),
    ...(p.accessories.length
      ? ['## Opcionales', '', ...p.accessories.map((a) => `- ${a.name}: + ${a.price}`), '']
      : []),
    ...(p.description ? ['## Descripción', '', p.description, ''] : []),
  ]
    .filter((l): l is string => typeof l === 'string')
    .join('\n')
}

/** /llms.txt (formato llmstxt.org): resumen del sitio con sus páginas clave. */
export async function llmsTxt(): Promise<string> {
  const [b, cats] = await Promise.all([businessInfo(), listCategories()])
  const site = getSiteUrl()
  return [
    `# ${b.name}`,
    '',
    `> ${b.description}`,
    '',
    'Fabricante e instalador de aberturas de aluminio (ventanas, puertas, puerta balcón, portones, mamparas). Tienda online con precios finales, cuotas sin interés y descuento en efectivo; también fabricación a medida con presupuesto.',
    '',
    businessMarkdown(b),
    '',
    'Para agentes: cada página del sitio devuelve Markdown si se pide con `Accept: text/markdown`. Hay un servidor MCP de solo lectura (buscar productos, ver fichas, categorías y datos del negocio):',
    `${site}/.well-known/mcp/server-card.json`,
    '',
    '## Páginas principales',
    '',
    ...Object.entries(b.pages).map(([k, v]) => `- [${k}](${v})`),
    '',
    '## Categorías',
    '',
    ...cats.map(
      (c) => `- [${c.parent ? `${c.parent} › ` : ''}${c.name}](${c.url}): ${c.products} productos`,
    ),
    '',
    '## Optional',
    '',
    `- [Sitemap](${site}/sitemap.xml)`,
    `- [Feed de productos (Google Merchant)](${site}/feed/google-merchant.xml)`,
    '',
  ].join('\n')
}
