import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { isAllowedOrigin } from '@/lib/forms/origin'
import { clientIp, createRateLimiter } from '@/lib/forms/rate-limit'
import { loadShop, priceCart } from '@/lib/shop/order'
import { cartSchema } from '@/lib/shop/schema'

/** POST /api/shop/cart — precios y disponibilidad actuales de los productos del carrito. */

const limiter = createRateLimiter({ limit: 90, windowMs: 10 * 60 * 1000 })

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req.headers, req.url)) return json({ error: 'Origen no permitido.' }, 403)
  if (!limiter.check(`cart:${clientIp(req.headers)}`).allowed)
    return json({ error: 'Demasiadas solicitudes.' }, 429)

  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return json({ error: 'Formato inválido.' }, 400)
  }
  const parsed = cartSchema.safeParse(raw)
  if (!parsed.success) return json({ error: 'Carrito inválido.' }, 422)

  const payload = await getPayload({ config: configPromise })
  const { config } = await loadShop(payload)
  const { lines } = await priceCart(payload, parsed.data, config)
  return json({ lines })
}
