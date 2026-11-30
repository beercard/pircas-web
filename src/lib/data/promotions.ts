import { cache } from 'react'

import { collectionTag } from '@/lib/cache-tags'
import { toShopPromo, type ShopPromo } from '@/lib/shop/promotions'

import { cachedQuery } from './client'

/** Promociones activadas (la vigencia por fecha se evalúa en cada visita, fuera del caché). */
export const getPromotions = cache(async (): Promise<ShopPromo[]> =>
  cachedQuery(['promotions'], [collectionTag('promotions')], async ({ payload }) => {
    const { docs } = await payload.find({
      collection: 'promotions',
      where: { enabled: { equals: true } },
      depth: 0,
      limit: 100,
      overrideAccess: true,
    })
    return docs.flatMap((d) => toShopPromo(d) ?? [])
  }),
)
