import { APIError, ValidationError, type FieldHook, type GlobalConfig } from 'payload'

import { authenticated, isSuperAdminUser } from '@/access'
import { revalidateGlobalHook } from '@/hooks/revalidate'
import { globalTag } from '@/lib/cache-tags'
import { decryptSecret, encryptSecret, isEncrypted, isMasked, maskSecret } from '@/lib/secret'
import {
  checkAccessToken,
  clearMercadoPagoCache,
  getMercadoPagoCredentials,
} from '@/lib/shop/mercadopago'

const CREDENTIAL = /^(APP_USR|TEST)-[\w-]{20,}$/
const TOKEN_FORMAT =
  'El Access Token debe empezar con APP_USR- o TEST- (copialo completo, sin espacios).'
const UNREADABLE = 'No se pudo leer: borrá el campo y pegá el token de nuevo'

/** El token nunca sale de la base completo: el panel y la API solo ven una versión enmascarada. */
const maskToken: FieldHook = ({ value }) => {
  const plain = decryptSecret(typeof value === 'string' ? value : null)
  return plain ? maskSecret(plain) : value ? UNREADABLE : null
}

/** Si no se tocó el campo (llega enmascarado) se conserva el guardado; si es nuevo, se cifra. */
const keepOrEncryptToken: FieldHook = async ({ value, req }) => {
  if (value === undefined || isMasked(value) || value === UNREADABLE) {
    const stored = (await req.payload.db.findGlobal({ slug: 'payments', req })) as {
      mercadopago?: { accessToken?: string | null } | null
    } | null
    return stored?.mercadopago?.accessToken ?? null
  }
  const plain = typeof value === 'string' ? value.trim() : ''
  if (!plain) return null
  // Se valida acá porque Payload corre la validación del campo después de este hook (ya cifrado).
  if (!CREDENTIAL.test(plain))
    throw new ValidationError({
      errors: [{ path: 'mercadopago.accessToken', message: TOKEN_FORMAT }],
    })
  return encryptSecret(plain)
}

const validateCredential =
  (label: string) =>
  (value: string | null | undefined): true | string =>
    !value ||
    isMasked(value) ||
    isEncrypted(value) ||
    value === UNREADABLE ||
    CREDENTIAL.test(value.trim())
      ? true
      : `${label} debe empezar con APP_USR- o TEST- (copiala completa, sin espacios).`

export const PaymentSettings: GlobalConfig = {
  slug: 'payments',
  label: 'Medios de pago',
  admin: {
    group: 'Configuración',
    description:
      'Cómo te pagan en la tienda: Mercado Pago (cobro online), transferencia bancaria y efectivo.',
  },
  access: { read: authenticated, update: authenticated },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Mercado Pago',
          description:
            'Conectá tu cuenta para que el cliente pague online (tarjeta, débito o dinero en cuenta) al terminar la compra.',
          fields: [
            {
              type: 'ui',
              name: 'mercadopagoStatus',
              admin: {
                components: {
                  Field: '@/components/admin/payments/MercadoPagoStatus#MercadoPagoStatus',
                },
              },
            },
            {
              name: 'mercadopago',
              type: 'group',
              label: false,
              fields: [
                {
                  name: 'enabled',
                  label: 'Ofrecer Mercado Pago en la tienda',
                  type: 'checkbox',
                  defaultValue: true,
                  admin: {
                    description:
                      'Con la cuenta conectada el cliente paga online. Sin conectar, el pedido queda registrado y le enviás el link de pago a mano.',
                  },
                },
                {
                  name: 'accessToken',
                  label: 'Access Token',
                  type: 'text',
                  // Cambiar el token cambia a qué cuenta entra la plata: solo un super administrador.
                  access: { update: ({ req }) => isSuperAdminUser(req.user) },
                  admin: {
                    autoComplete: 'off',
                    description:
                      'Empieza con APP_USR- (producción) o TEST- (pruebas: no cobra de verdad). Una vez guardado solo se ven los últimos 4 caracteres; para cambiarlo, borrá el campo y pegá el nuevo.',
                  },
                  validate: validateCredential('El Access Token'),
                  hooks: { afterRead: [maskToken], beforeChange: [keepOrEncryptToken] },
                },
                {
                  name: 'publicKey',
                  label: 'Public Key',
                  type: 'text',
                  access: { update: ({ req }) => isSuperAdminUser(req.user) },
                  admin: {
                    autoComplete: 'off',
                    description: 'Opcional: sirve de referencia de qué cuenta está conectada.',
                  },
                  validate: validateCredential('La Public Key'),
                },
              ],
            },
          ],
        },
        {
          label: 'Transferencia bancaria',
          description:
            'Estos datos se muestran al cliente al confirmar la compra y en el email del pedido.',
          fields: [
            {
              name: 'transfer',
              type: 'group',
              label: false,
              fields: [
                {
                  name: 'enabled',
                  label: 'Aceptar transferencia',
                  type: 'checkbox',
                  defaultValue: true,
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'holder',
                      label: 'Titular de la cuenta',
                      type: 'text',
                      admin: { width: '50%' },
                    },
                    {
                      name: 'bank',
                      label: 'Banco o billetera',
                      type: 'text',
                      admin: { width: '50%' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'cbu',
                      label: 'CBU / CVU',
                      type: 'text',
                      admin: { width: '34%' },
                      validate: (v: string | null | undefined) =>
                        !v ||
                        /^\d{22}$/.test(v.replace(/\s/g, '')) ||
                        'El CBU / CVU tiene 22 números.',
                    },
                    { name: 'alias', label: 'Alias', type: 'text', admin: { width: '33%' } },
                    { name: 'cuit', label: 'CUIT / CUIL', type: 'text', admin: { width: '33%' } },
                  ],
                },
                {
                  name: 'instructions',
                  label: 'Indicaciones para el cliente',
                  type: 'textarea',
                  defaultValue:
                    'Transferí el total y envianos el comprobante por WhatsApp indicando tu número de pedido.',
                },
              ],
            },
          ],
        },
        {
          label: 'Efectivo',
          fields: [
            {
              name: 'cash',
              type: 'group',
              label: false,
              fields: [
                {
                  name: 'enabled',
                  label: 'Aceptar efectivo al retirar en el taller',
                  type: 'checkbox',
                  defaultValue: true,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  endpoints: [
    {
      // GET /api/globals/payments/mercadopago-status — prueba las credenciales guardadas.
      path: '/mercadopago-status',
      method: 'get',
      handler: async (req) => {
        if (!req.user) throw new APIError('No autorizado.', 401)
        clearMercadoPagoCache()
        const headers = { 'Cache-Control': 'no-store' }
        const creds = await getMercadoPagoCredentials()
        if (!creds) return Response.json({ connected: false }, { headers })
        try {
          const account = await checkAccessToken(creds.accessToken)
          return Response.json({ connected: true, source: creds.source, account }, { headers })
        } catch (err) {
          return Response.json(
            { connected: false, source: creds.source, error: (err as Error).message },
            { headers },
          )
        }
      },
    },
  ],
  hooks: {
    afterChange: [
      ({ doc }) => {
        clearMercadoPagoCache()
        return doc
      },
      // La tienda muestra los medios de pago y si se paga online o con link.
      revalidateGlobalHook('payments', [globalTag('shop-settings')]),
    ],
  },
}
