/**
 * Configuración central de WhatsApp. El número se edita en el CMS
 * (Datos del negocio → WhatsApp); WHATSAPP_NUMBER es el valor de respaldo.
 */

export type WhatsAppConfig = { number: string | null; defaultMessage: string }

type SettingsLike = {
  whatsapp?: { number?: string | null; defaultMessage?: string | null } | null
} | null

export const DEFAULT_WHATSAPP_MESSAGE = 'Hola PIRCAS, quiero pedir un presupuesto'

export function normalizePhone(raw: string | null | undefined): string | null {
  const digits = (raw ?? '').replace(/\D/g, '')
  return digits.length >= 8 ? digits : null
}

export function getWhatsAppConfig(settings: SettingsLike): WhatsAppConfig {
  return {
    number:
      normalizePhone(settings?.whatsapp?.number) ?? normalizePhone(process.env.WHATSAPP_NUMBER),
    defaultMessage: settings?.whatsapp?.defaultMessage || DEFAULT_WHATSAPP_MESSAGE,
  }
}

export function whatsappUrl(config: WhatsAppConfig, message?: string | null): string | null {
  if (!config.number) return null
  const text = (message || config.defaultMessage).trim()
  return `https://wa.me/${config.number}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

/** Mensaje contextual para un producto o línea. */
export const productWhatsAppMessage = (name: string) =>
  `Hola PIRCAS, quiero consultar por ${name}. ¿Me pueden pasar un presupuesto?`

/**
 * Enlace `tel:` del "Teléfono (visible)" de Datos del negocio. Antes se marcaba siempre el
 * número de WhatsApp: si el teléfono visible era otro (ej: el fijo del local), la llamada
 * iba a un número distinto del que se mostraba.
 * - Con código de país (54…) se usa tal cual.
 * - Si es la misma línea que WhatsApp, se usa el número completo de WhatsApp.
 * - Si no, se le agrega +54 (Argentina) sin el 0 inicial.
 */
export function phoneHref(
  phone: string | null | undefined,
  whatsappNumber?: string | null,
): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (digits.length < 6) return null
  if (digits.startsWith('54') && digits.length >= 12) return `tel:+${digits}`
  const local = digits.replace(/^0+/, '')
  const wa = (whatsappNumber ?? '').replace(/\D/g, '')
  if (wa && wa.endsWith(local)) return `tel:+${wa}`
  return `tel:+54${local}`
}
