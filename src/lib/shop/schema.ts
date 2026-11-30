import { z } from 'zod'

import { attributionSchema, emailSchema, phoneSchema } from '@/lib/forms/schemas'

import { ACCESSORIES, COLORS } from './options'

const text = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim())
    .pipe(z.string().max(max, `Máximo ${max} caracteres.`))

const required = (max: number, message: string) => text(max).refine((v) => v.length > 0, message)
const optional = (max: number) => text(max).optional().or(z.literal(''))

export const MAX_QTY = 50

export const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  color: z
    .enum(COLORS.map((c) => c.value) as [string, ...string[]])
    .nullable()
    .optional(),
  accessories: z
    .array(z.enum(ACCESSORIES.map((a) => a.value) as [string, ...string[]]))
    .max(ACCESSORIES.length)
    .optional()
    .transform((v) => [...new Set(v ?? [])].sort()),
  /** Medida elegida (productos con varias medidas). */
  measure: text(60).nullable().optional(),
  /** Opción con precio propio (ej. "Reja 3/8"). */
  option: text(60).nullable().optional(),
  /** Elecciones sin cambio de precio, una por grupo (ej. giro, vidrio). */
  choices: z.array(text(60)).max(4).optional(),
  quantity: z.number().int().min(1).max(MAX_QTY),
})

export const cartSchema = z.array(cartItemSchema).min(1, 'Tu carrito está vacío.').max(40)

/** Datos del checkout. El servidor recalcula precios, envío y total: nunca vienen del navegador. */
export const checkoutSchema = z
  .object({
    items: cartSchema,
    fullName: required(120, 'Ingresá tu nombre y apellido.').refine(
      (v) => v.length >= 3,
      'Ingresá tu nombre y apellido.',
    ),
    email: emailSchema.refine((v) => v.length > 0, 'Ingresá tu email para enviarte el pedido.'),
    phone: phoneSchema.refine(
      (v) => v.replace(/\D/g, '').length >= 8,
      'Ingresá tu celular con código de área.',
    ),
    document: optional(20),
    shippingCode: required(60, 'Elegí una forma de entrega.'),
    address: optional(160),
    city: optional(100),
    province: optional(60),
    zip: optional(12),
    paymentMethod: z.enum(['transfer', 'mercadopago', 'cash'], 'Elegí un medio de pago.'),
    coupon: optional(40),
    notes: optional(600),
    /** Total que vio el cliente: solo se compara, para avisarle si cambió un precio. */
    expectedTotal: z.number().nonnegative().max(1e10),
    turnstileToken: z.string().max(4096).optional(),
    website: z.string().max(200).optional(),
    attribution: attributionSchema,
  })
  .strict()

export const couponSchema = z.object({
  code: required(40, 'Ingresá un cupón.'),
  items: cartSchema,
  paymentMethod: z.enum(['transfer', 'mercadopago', 'cash']),
})

export type CheckoutData = z.infer<typeof checkoutSchema>
export type CartItemInput = z.infer<typeof cartItemSchema>
