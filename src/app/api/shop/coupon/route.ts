import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { isAllowedOrigin } from '@/lib/forms/origin'
import { clientIp, createRateLimiter } from '@/lib/forms/rate-limit'
import { findCoupon, loadShop, priceCart, toPricedLines } from '@/lib/shop/order'
import { checkCoupon, orderTotals } from '@/lib/shop/pricing'
import { couponSchema } from '@/lib/shop/schema'

/** POST /api/shop/coupon — valida un cupón contra el carrito. */

const limiter = createRateLimiter({ limit: 20, windowMs: 10 * 60 * 1000 })

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req.headers, req.url)) return json({ error: 'Origen no permitido.' }, 403)
  if (!limiter.check(`coupon:${clientIp(req.headers)}`).allowed)
    return json({ error: 'Demasiados intentos. Esperá unos minutos.' }, 429)

  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return json({ error: 'Formato inválido.' }, 400)
  }
  const parsed = couponSchema.safeParse(raw)
  if (!parsed.success) return json({ error: 'Ingresá un cupón válido.' }, 422)

  const payload = await getPayload({ config: configPromise })
  const { config } = await loadShop(payload)
  const { lines } = await priceCart(payload, parsed.data.items, config)
  const { subtotal } = orderTotals(toPricedLines(lines), parsed.data.paymentMethod)
  const coupon = await findCoupon(payload, parsed.data.code)
  const check = checkCoupon(coupon, subtotal)
  if (!check.ok) return json({ error: check.error }, 422)
  return json({ code: coupon!.code, effect: check.effect })
}
