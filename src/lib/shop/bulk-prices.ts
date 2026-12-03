import { APIError, type Endpoint } from 'payload'
import { z } from 'zod'

const price = z.number().min(1).max(1e9)
const sale = z.number().min(0).max(1e9).nullable()

const bodySchema = z.object({
  changes: z
    .array(
      z.object({
        id: z.number().int().positive(),
        price: price.optional(),
        salePrice: sale.optional(),
        variants: z
          .array(z.object({ id: z.string().max(60), price, salePrice: sale }))
          .max(300)
          .optional(),
      }),
    )
    .min(1)
    .max(200),
})

/**
 * POST /api/products/bulk-prices — guarda precios de muchos productos a la vez (pantalla
 * "Actualizar precios"). Los productos con cambios sin publicar se saltean: guardarlos acá
 * publicaría también esos borradores.
 */
export const bulkPricesEndpoint: Omit<Endpoint, 'root'> = {
  path: '/bulk-prices',
  method: 'post',
  handler: async (req) => {
    if (!req.user) throw new APIError('No autorizado.', 401)
    const parsed = bodySchema.safeParse(await req.json?.().catch(() => null))
    if (!parsed.success) throw new APIError('Revisá los precios: hay valores inválidos.', 400)

    const saved: number[] = []
    const skipped: { name: string; reason: string }[] = []
    for (const change of parsed.data.changes) {
      const doc = await req.payload.findByID({
        collection: 'products',
        id: change.id,
        depth: 0,
        draft: true,
        disableErrors: true,
        overrideAccess: false,
        req,
      })
      if (!doc) continue
      if (doc._status !== 'published') {
        skipped.push({ name: doc.name, reason: 'tiene cambios sin publicar' })
        continue
      }
      const byId = new Map((change.variants ?? []).map((v) => [v.id, v]))
      try {
        await req.payload.update({
          collection: 'products',
          id: change.id,
          data: {
            _status: 'published',
            shop: {
              ...doc.shop,
              ...(change.price !== undefined ? { price: change.price } : {}),
              ...(change.salePrice !== undefined ? { salePrice: change.salePrice || null } : {}),
              variants: (doc.shop?.variants ?? []).map((v) => {
                const c = v.id ? byId.get(v.id) : undefined
                return c ? { ...v, price: c.price, salePrice: c.salePrice || null } : v
              }),
            },
          },
          depth: 0,
          overrideAccess: false,
          user: req.user,
          req,
          // Solo cambian precios: no rehacer la marca de agua de las fotos (lento con muchos productos).
          context: { skipWatermark: true },
        })
        saved.push(change.id)
      } catch (err) {
        req.payload.logger.error({ err, product: change.id }, 'bulk price update failed')
        skipped.push({ name: doc.name, reason: 'no se pudo guardar (revisá el producto)' })
      }
    }
    return Response.json({ saved, skipped }, { headers: { 'Cache-Control': 'no-store' } })
  },
}
