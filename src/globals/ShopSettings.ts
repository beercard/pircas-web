import type { GlobalConfig } from 'payload'

import { authenticated, superAdminField } from '@/access'
import { revalidateGlobalHook } from '@/hooks/revalidate'

export const ShopSettings: GlobalConfig = {
  slug: 'shop-settings',
  label: 'Tienda online',
  admin: {
    group: 'Configuración',
    description:
      'Descuentos, cuotas, envíos y avisos de la tienda. Mercado Pago y los datos para transferencia están en "Medios de pago". Los precios se cargan en cada producto o en "Actualizar precios".',
  },
  // El sitio lo lee del lado del servidor (los datos bancarios solo los ve quien compró).
  access: { read: authenticated, update: authenticated },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'General',
          fields: [
            {
              name: 'enabled',
              label: 'Tienda abierta',
              type: 'checkbox',
              defaultValue: true,
              admin: {
                description: 'Si la desactivás, se oculta la tienda y no se puede comprar.',
              },
            },
            {
              name: 'announcement',
              label: 'Cartel promocional',
              type: 'text',
              defaultValue: '20% OFF pagando por transferencia · 3 cuotas sin interés',
              admin: { description: 'Franja arriba de todo el sitio. Vacío = no se muestra.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'transferDiscount',
                  label: '% descuento en efectivo',
                  type: 'number',
                  min: 0,
                  max: 90,
                  defaultValue: 20,
                  admin: { width: '33%' },
                },
                {
                  name: 'discountOnTransfer',
                  label: 'El descuento también vale para transferencia',
                  type: 'checkbox',
                  defaultValue: false,
                  admin: {
                    width: '33%',
                    description:
                      'Apagado: el precio con descuento es solo pagando en efectivo; la transferencia paga el precio de lista.',
                  },
                },
                {
                  name: 'installments',
                  label: 'Cuotas sin interés con tarjeta',
                  type: 'number',
                  min: 1,
                  max: 24,
                  defaultValue: 3,
                  admin: { width: '33%' },
                },
                {
                  name: 'deliveryTime',
                  label: 'Plazo de entrega general',
                  type: 'text',
                  maxLength: 60,
                  admin: { width: '33%', placeholder: 'Ej: 10 a 15 días' },
                },
                // Solo lo usan los presupuestos anteriores.
                { name: 'validityDays', type: 'number', defaultValue: 7, admin: { hidden: true } },
              ],
            },
            // Ya no se usa: los precios se cargan finales, con IVA incluido.
            { name: 'vatPercent', type: 'number', defaultValue: 0, admin: { hidden: true } },
            {
              name: 'thanksMessage',
              label: 'Mensaje de la página de gracias',
              type: 'textarea',
              defaultValue:
                'Recibimos tu pedido. Te escribimos por WhatsApp o email para coordinar el pago y la entrega.',
            },
            {
              name: 'buttons',
              label: 'Textos de los botones',
              type: 'group',
              admin: {
                description:
                  'Texto de los botones de los productos. Si dejás uno vacío se usa el texto original.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'card',
                      label: 'En la tarjeta del producto (listado)',
                      type: 'text',
                      maxLength: 40,
                      admin: { width: '50%', placeholder: 'Ver producto' },
                    },
                    {
                      name: 'choose',
                      label: 'En la tarjeta de la tienda (productos con medidas)',
                      type: 'text',
                      maxLength: 40,
                      admin: { width: '50%', placeholder: 'Elegir opciones' },
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'add',
                      label: 'Botón principal de la ficha',
                      type: 'text',
                      maxLength: 40,
                      admin: { width: '50%', placeholder: 'Agregar al carrito' },
                    },
                    {
                      name: 'now',
                      label: 'Botón secundario de la ficha',
                      type: 'text',
                      maxLength: 40,
                      admin: { width: '50%', placeholder: 'Comprar ahora' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Envíos y retiro',
          fields: [
            {
              name: 'shippingMethods',
              label: 'Formas de entrega',
              labels: { singular: 'Forma de entrega', plural: 'Formas de entrega' },
              type: 'array',
              admin: {
                initCollapsed: true,
                description: 'El cliente elige una al comprar. La primera es la predeterminada.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'label',
                      label: 'Nombre',
                      type: 'text',
                      required: true,
                      admin: { width: '50%' },
                    },
                    {
                      name: 'type',
                      label: 'Tipo',
                      type: 'select',
                      required: true,
                      defaultValue: 'delivery',
                      options: [
                        { label: 'Retiro en el taller', value: 'pickup' },
                        { label: 'Envío a domicilio', value: 'delivery' },
                      ],
                      admin: { width: '50%' },
                    },
                  ],
                },
                { name: 'description', label: 'Aclaración', type: 'text' },
                {
                  type: 'row',
                  admin: { condition: (_, s) => s?.type === 'delivery' },
                  fields: [
                    {
                      name: 'quoteLater',
                      label: 'Costo a coordinar (se informa después)',
                      type: 'checkbox',
                      defaultValue: false,
                      admin: { width: '34%' },
                    },
                    {
                      name: 'price',
                      label: 'Costo (ARS)',
                      type: 'number',
                      min: 0,
                      admin: { width: '33%', condition: (_, s) => !s?.quoteLater },
                    },
                    {
                      name: 'freeFrom',
                      label: 'Gratis desde (ARS)',
                      type: 'number',
                      min: 0,
                      admin: { width: '33%', condition: (_, s) => !s?.quoteLater },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Avisos',
          fields: [
            {
              name: 'notificationEmails',
              label: 'Emails que reciben cada pedido',
              labels: { singular: 'Email', plural: 'Emails' },
              type: 'array',
              access: { read: superAdminField, update: superAdminField },
              admin: {
                description:
                  'Si queda vacío se usan los destinatarios de las consultas (Formularios y cotizador).',
              },
              fields: [{ name: 'email', label: 'Email', type: 'email', required: true }],
            },
          ],
        },
      ],
    },
  ],
  hooks: { afterChange: [revalidateGlobalHook('shop-settings')] },
}
