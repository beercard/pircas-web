import { getProductCategories, getProducts } from '@/lib/data/catalog'
import { getSiteSettings } from '@/lib/data/globals'
import { getSiteUrl } from '@/lib/routes'
import { getShopConfig, toShopProduct } from '@/lib/shop/config'
import {
  buildFeedItems,
  categoryPathFor,
  renderFeedXml,
  type FeedInput,
} from '@/lib/shop/merchant-feed'

/**
 * GET /feed/google-merchant.xml — productos de la tienda para Google Merchant Center.
 * Cargar esta dirección en Merchant Center → Productos → Fuentes de datos → "Archivo
 * programado" (Google la vuelve a leer todos los días). Se arma con los mismos datos y
 * precios que la tienda.
 */
export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  const [products, categories, config, site] = await Promise.all([
    getProducts({ shop: true, limit: 2000, full: true }),
    getProductCategories(),
    getShopConfig(),
    getSiteSettings(),
  ])
  const byId = new Map(categories.map((c) => [c.id, c]))
  const inputs: FeedInput[] = products.flatMap((product) => {
    const shop = toShopProduct(product, config, { full: true })
    return shop ? [{ product, shop, categoryPath: categoryPathFor(product.category, byId) }] : []
  })
  const siteUrl = getSiteUrl()
  const brand = site.brandName || 'Pircas'
  const { items, skipped } = buildFeedItems(inputs, { siteUrl, brand })
  const xml = renderFeedXml(items, { title: brand, siteUrl, skipped })
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=900',
      'X-Robots-Tag': 'noindex',
      'X-Feed-Items': String(items.length),
      'X-Feed-Skipped': String(skipped.length),
    },
  })
}
