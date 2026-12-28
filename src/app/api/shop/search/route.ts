import type { NextRequest } from 'next/server'

import { getProducts } from '@/lib/data/catalog'
import { clientIp, createRateLimiter } from '@/lib/forms/rate-limit'
import { getShopConfig, toShopProduct } from '@/lib/shop/config'
import { matchesSearch } from '@/lib/shop/search'

/** GET /api/shop/search?q= — sugerencias del buscador del encabezado. */

const limiter = createRateLimiter({ limit: 240, windowMs: 10 * 60 * 1000 })

export async function GET(req: NextRequest) {
  const headers = { 'Cache-Control': 'no-store' }
  if (!limiter.check(`search:${clientIp(req.headers)}`).allowed)
    return Response.json({ results: [] }, { status: 429, headers })
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80)
  if (q.length < 2) return Response.json({ results: [] }, { headers })

  const [config, docs] = await Promise.all([
    getShopConfig(),
    getProducts({ shop: true, limit: 2000 }),
  ])
  const results = config.enabled
    ? docs
        .filter((d) => {
          const category =
            d.category && typeof d.category === 'object' ? d.category.name : undefined
          const line = d.line && typeof d.line === 'object' ? d.line.name : undefined
          return matchesSearch(q, [d.name, category, line, d.shortDescription])
        })
        .flatMap((d) => toShopProduct(d, config) ?? [])
    : []
  return Response.json(
    {
      total: results.length,
      results: results.slice(0, 6).map((p) => ({
        slug: p.slug,
        name: p.name,
        image: p.image?.url ?? null,
        price: p.price.list,
        from: p.priceVaries,
      })),
    },
    { headers },
  )
}
