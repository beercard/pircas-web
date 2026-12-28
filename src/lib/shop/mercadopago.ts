import { getPayload } from 'payload'

import { decryptSecret } from '@/lib/secret'

/**
 * Mercado Pago (Checkout Pro) por API REST, sin SDK.
 * Las credenciales se cargan en el panel (Configuración → Medios de pago); si no hay ninguna,
 * se usa la variable MERCADOPAGO_ACCESS_TOKEN. Sin credenciales el pedido se registra igual
 * y el pago con Mercado Pago se coordina a mano (link de pago).
 */

const API = 'https://api.mercadopago.com'

export type MercadoPagoCredentials = {
  accessToken: string
  /** De dónde salió: el panel o la variable de entorno. */
  source: 'panel' | 'env'
}

// Se relee cada 5 min; sin credenciales (o si falló la base), cada 30 s (y al instante en esta instancia cuando se guardan cambios).
let cached: { at: number; value: MercadoPagoCredentials | null } | null = null

export const clearMercadoPagoCache = () => {
  cached = null
}

/** Lee las credenciales guardadas (descifradas). Solo del lado del servidor. */
export async function getMercadoPagoCredentials(): Promise<MercadoPagoCredentials | null> {
  if (cached && Date.now() - cached.at < (cached.value ? 5 * 60_000 : 30_000)) return cached.value
  let value: MercadoPagoCredentials | null = null
  try {
    // Import diferido: la configuración de Payload importa este archivo (evita el ciclo).
    const { default: config } = await import('@payload-config')
    const payload = await getPayload({ config })
    // Lectura directa de la base: el token guardado está cifrado y nunca pasa por la API.
    const doc = (await payload.db.findGlobal({ slug: 'payments' })) as {
      mercadopago?: { enabled?: boolean | null; accessToken?: string | null } | null
    } | null
    const mp = doc?.mercadopago
    if (mp?.enabled === false) value = null
    else {
      const panel = decryptSecret(mp?.accessToken)
      if (panel) value = { accessToken: panel, source: 'panel' }
      else if (process.env.MERCADOPAGO_ACCESS_TOKEN)
        value = { accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN, source: 'env' }
    }
  } catch {
    value = process.env.MERCADOPAGO_ACCESS_TOKEN
      ? { accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN, source: 'env' }
      : null
  }
  cached = { at: Date.now(), value }
  return value
}

const token = async () => (await getMercadoPagoCredentials())?.accessToken ?? null

export const isMercadoPagoConnected = async (): Promise<boolean> => Boolean(await token())

export type MercadoPagoAccount = {
  id: number
  nickname: string | null
  email: string | null
  /** false = credenciales de prueba (no cobran de verdad). */
  liveMode: boolean
}

/** Verifica un token consultando la cuenta a la que pertenece. */
export async function checkAccessToken(accessToken: string): Promise<MercadoPagoAccount> {
  const res = await fetch(`${API}/users/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10_000),
  })
  if (res.status === 401 || res.status === 403)
    throw new Error('Mercado Pago rechazó el Access Token. Revisá que esté completo y vigente.')
  if (!res.ok) throw new Error(`Mercado Pago respondió ${res.status}. Probá de nuevo en un rato.`)
  const u = (await res.json()) as { id: number; nickname?: string; email?: string }
  return {
    id: u.id,
    nickname: u.nickname ?? null,
    email: u.email ?? null,
    liveMode: !accessToken.startsWith('TEST-'),
  }
}

export type PreferenceInput = {
  orderNumber: string
  title: string
  total: number
  installments: number
  payer: { name: string; email?: string }
  returnUrl: string
  /** URL pública del webhook (Mercado Pago no acepta localhost). */
  notificationUrl: string | null
}

/** Crea la preferencia de pago y devuelve la URL a la que se redirige al cliente. */
export async function createPreference(input: PreferenceInput): Promise<string | null> {
  const accessToken = await token()
  if (!accessToken) return null
  const res = await fetch(`${API}/checkout/preferences`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': input.orderNumber,
    },
    body: JSON.stringify({
      // Un solo ítem por el total: el detalle queda en el pedido y el monto coincide siempre.
      items: [{ title: input.title, quantity: 1, unit_price: input.total, currency_id: 'ARS' }],
      payer: { name: input.payer.name, email: input.payer.email || undefined },
      external_reference: input.orderNumber,
      payment_methods: { installments: Math.max(1, input.installments) },
      back_urls: { success: input.returnUrl, pending: input.returnUrl, failure: input.returnUrl },
      auto_return: input.returnUrl.startsWith('https://') ? 'approved' : undefined,
      notification_url: input.notificationUrl || undefined,
      statement_descriptor: 'PIRCAS',
    }),
    signal: AbortSignal.timeout(12_000),
  })
  if (!res.ok) throw new Error(`Mercado Pago respondió ${res.status}`)
  const data = (await res.json()) as { init_point?: string }
  return data.init_point ?? null
}

export type PaymentInfo = {
  id: string
  status: string
  orderNumber: string | null
  amount: number
}

/**
 * Consulta un pago directamente a Mercado Pago. El webhook nunca confía en el cuerpo que
 * recibe: solo toma el id y pregunta el estado real con nuestras credenciales.
 */
export async function getPayment(id: string): Promise<PaymentInfo | null> {
  const accessToken = await token()
  if (!accessToken || !/^\d{1,30}$/.test(id)) return null
  const res = await fetch(`${API}/v1/payments/${id}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(12_000),
  })
  if (!res.ok) return null
  const p = (await res.json()) as {
    id?: number
    status?: string
    external_reference?: string
    transaction_amount?: number
  }
  return {
    id: String(p.id ?? id),
    status: p.status ?? 'unknown',
    orderNumber: p.external_reference ?? null,
    amount: p.transaction_amount ?? 0,
  }
}
