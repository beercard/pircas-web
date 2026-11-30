/**
 * Abstracción única de eventos de analítica.
 *
 * - Si hay Google Tag Manager, los eventos solo se envían al dataLayer (GTM decide
 *   a qué herramientas mandarlos) → evita contar dos veces.
 * - Sin GTM, se envían directo a GA4 (gtag) y a Meta Pixel (fbq).
 *
 * Los componentes nunca llaman a gtag/fbq directamente: usan `track()`.
 */

export type AnalyticsEventName =
  | 'page_view'
  | 'product_view'
  | 'project_view'
  | 'quote_start'
  | 'quote_step'
  | 'quote_submit'
  | 'contact_submit'
  | 'whatsapp_click'
  | 'phone_click'
  | 'map_click'
  | 'advisor_complete'
  | 'checkout_error'

/** Eventos de comercio electrónico (nombres estándar de GA4). */
export type EcommerceEventName =
  | 'view_item_list'
  | 'view_item'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'view_cart'
  | 'begin_checkout'
  | 'add_shipping_info'
  | 'add_payment_info'
  | 'purchase'

export type EcommerceItem = {
  item_id: string
  item_name: string
  item_category?: string
  item_variant?: string
  price: number
  quantity: number
}

export type AnalyticsParams = Record<string, string | number | boolean | undefined>

export type AnalyticsRuntimeConfig = {
  gtm: boolean
  ga4: boolean
  metaPixel: boolean
  /** "AW-123/label" para registrar conversiones de Google Ads al enviar formularios. */
  adsLeadSendTo?: string
}

type Gtag = (...args: unknown[]) => void
type Fbq = (...args: unknown[]) => void

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
    fbq?: Fbq
    __pircasAnalytics?: AnalyticsRuntimeConfig
  }
}

/** Eventos que en Meta se registran como eventos estándar. */
const META_STANDARD: Partial<Record<AnalyticsEventName, string>> = {
  page_view: 'PageView',
  product_view: 'ViewContent',
  project_view: 'ViewContent',
  quote_submit: 'Lead',
  contact_submit: 'Contact',
  whatsapp_click: 'Contact',
  phone_click: 'Contact',
}

const LEAD_EVENTS: AnalyticsEventName[] = ['quote_submit', 'contact_submit']

const clean = (params: AnalyticsParams) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''))

export function track(event: AnalyticsEventName, params: AnalyticsParams = {}): void {
  if (typeof window === 'undefined') return
  const cfg = window.__pircasAnalytics
  if (!cfg) return
  const data = clean(params)

  if (cfg.gtm) {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event, ...data })
    return
  }

  if (cfg.ga4 && window.gtag) {
    window.gtag('event', event, data)
    if (cfg.adsLeadSendTo && LEAD_EVENTS.includes(event)) {
      window.gtag('event', 'conversion', { send_to: cfg.adsLeadSendTo })
    }
  }

  if (cfg.metaPixel && window.fbq) {
    const standard = META_STANDARD[event]
    if (standard) window.fbq('track', standard, data)
    else window.fbq('trackCustom', event, data)
  }
}

const META_ECOMMERCE: Partial<Record<EcommerceEventName, string>> = {
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  add_payment_info: 'AddPaymentInfo',
  purchase: 'Purchase',
}

/**
 * Eventos de tienda con el detalle de productos: formato `ecommerce` de GA4 para GTM, gtag y
 * los equivalentes de Meta (con content_ids para catálogo y remarketing).
 */
export function trackEcommerce(
  event: EcommerceEventName,
  items: EcommerceItem[],
  params: AnalyticsParams & { value?: number } = {},
): void {
  if (typeof window === 'undefined') return
  const cfg = window.__pircasAnalytics
  if (!cfg || !items.length) return
  const value = params.value ?? items.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const ecommerce = { currency: 'ARS', ...clean(params), value, items }

  if (cfg.gtm) {
    window.dataLayer = window.dataLayer || []
    // Se limpia el evento anterior para que GTM no mezcle productos.
    window.dataLayer.push({ ecommerce: null })
    window.dataLayer.push({ event, ecommerce })
    return
  }
  if (cfg.ga4 && window.gtag) window.gtag('event', event, ecommerce)
  const standard = META_ECOMMERCE[event]
  if (cfg.metaPixel && window.fbq && standard)
    window.fbq('track', standard, {
      currency: 'ARS',
      value,
      content_type: 'product',
      content_ids: items.map((i) => i.item_id),
      contents: items.map((i) => ({ id: i.item_id, quantity: i.quantity, item_price: i.price })),
      num_items: items.reduce((n, i) => n + i.quantity, 0),
    })
}
