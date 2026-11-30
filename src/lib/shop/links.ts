import type { Order } from '@/payload-types'
import { absoluteUrl, ROUTES } from '@/lib/routes'

/** Enlace privado del pedido (número + token). Los presupuestos anteriores tienen su página. */
export const orderUrl = (order: Pick<Order, 'orderNumber' | 'kind'>, token: string) =>
  absoluteUrl(
    `${order.kind === 'quote' ? ROUTES.oldQuote : ROUTES.order}/${order.orderNumber}?t=${token}`,
  )

/** Celulares argentinos: 54 9 + área + número (sin 0 ni 15). */
export function toWhatsAppNumber(raw: string | null | undefined): string | null {
  const digits = (raw ?? '').replace(/\D/g, '')
  if (digits.length < 8) return null
  const local = digits.startsWith('54')
    ? digits.slice(2).replace(/^9/, '')
    : digits.replace(/^0/, '')
  const clean = local.replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2')
  return clean.length >= 10 ? `549${clean}` : null
}
