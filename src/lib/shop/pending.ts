import { APIError, type Endpoint, type Payload } from 'payload'

export type PendingProducts = {
  /** Publicados, con cambios guardados que todavía no se ven en la web. */
  changed: { id: number; name: string }[]
  /** Nunca publicados (no están en la web). */
  never: { id: number; name: string }[]
}

/**
 * Productos con cambios sin publicar. El editor guarda solo cada cambio como borrador: hasta
 * tocar "Publicar cambios", la web sigue mostrando lo publicado (precios incluidos).
 */
export async function pendingProducts(payload: Payload): Promise<PendingProducts> {
  const [latest, published] = await Promise.all([
    // Con `draft: true` se lee la última versión de cada producto.
    payload.find({
      collection: 'products',
      draft: true,
      where: { _status: { equals: 'draft' } },
      select: { name: true },
      depth: 0,
      limit: 1000,
      pagination: false,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'published' } },
      select: { name: true },
      depth: 0,
      limit: 1000,
      pagination: false,
      overrideAccess: true,
    }),
  ])
  const live = new Set(published.docs.map((d) => d.id))
  const rows = latest.docs.map((d) => ({ id: d.id, name: d.name }))
  return {
    changed: rows.filter((r) => live.has(r.id)),
    never: rows.filter((r) => !live.has(r.id)),
  }
}

/** GET /api/products/pending — para la columna "Publicación" del listado. */
export const pendingProductsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/pending',
  method: 'get',
  handler: async (req) => {
    if (!req.user) throw new APIError('No autorizado.', 401)
    return Response.json(await pendingProducts(req.payload), {
      headers: { 'Cache-Control': 'no-store' },
    })
  },
}
