import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { clientIp, createRateLimiter } from '@/lib/forms/rate-limit'
import { orderUrl } from '@/lib/shop/links'
import { findOrderByToken, paymentLink } from '@/lib/shop/order'

/** GET /api/shop/pay?n=&t= — genera el enlace de Mercado Pago de un pedido impago y redirige. */

const limiter = createRateLimiter({ limit: 15, windowMs: 10 * 60 * 1000 })

export async function GET(req: NextRequest) {
  if (!limiter.check(`pay:${clientIp(req.headers)}`).allowed)
    return new Response('Demasiados intentos. Esperá unos minutos.', { status: 429 })
  const token = req.nextUrl.searchParams.get('t') ?? ''
  const payload = await getPayload({ config: configPromise })
  const order = await findOrderByToken(payload, req.nextUrl.searchParams.get('n') ?? '', token)
  if (!order) return new Response('Pedido no encontrado.', { status: 404 })
  const url = orderUrl(order, token)
  const payable =
    order.kind === 'order' &&
    order.paymentMethod === 'mercadopago' &&
    order.paymentStatus !== 'paid' &&
    order.paymentStatus !== 'refunded' &&
    order.status !== 'cancelled'
  const link = payable ? await paymentLink(payload, order, url) : null
  return Response.redirect(link ?? url, 303)
}
