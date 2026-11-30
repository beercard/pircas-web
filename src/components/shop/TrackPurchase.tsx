'use client'

import { useEffect } from 'react'

import { trackEcommerce, type EcommerceItem } from '@/lib/analytics/track'

/** Conversión de compra en la página de gracias: una sola vez por pedido. */
export function TrackPurchase({
  orderNumber,
  value,
  shipping,
  coupon,
  items,
}: {
  orderNumber: string
  value: number
  shipping: number
  coupon?: string
  items: EcommerceItem[]
}) {
  useEffect(() => {
    const key = `pircas-compra-${orderNumber}`
    try {
      if (window.localStorage.getItem(key)) return
      window.localStorage.setItem(key, '1')
    } catch {
      // Sin almacenamiento: se registra igual (GA4 descarta transaction_id repetidos).
    }
    trackEcommerce('purchase', items, { transaction_id: orderNumber, value, shipping, coupon })
  }, [orderNumber, value, shipping, coupon, items])
  return null
}
