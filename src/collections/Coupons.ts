import type { CollectionConfig } from 'payload'

import { authenticated } from '@/access'

/** Cupones que el cliente escribe en el checkout. */
export const Coupons: CollectionConfig<'coupons'> = {
  slug: 'coupons',
  labels: { singular: 'Cupón', plural: 'Cupones' },
  admin: {
    group: 'Ventas',
    useAsTitle: 'code',
    defaultColumns: ['code', 'type', 'value', 'used', 'endsAt', 'enabled'],
    description: 'El cliente lo escribe en el checkout. Se suma a las promociones vigentes.',
  },
  defaultSort: '-createdAt',
  access: {
    read: authenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          label: 'Código',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          maxLength: 40,
          admin: { width: '34%', placeholder: 'Ej: BIENVENIDA10' },
          hooks: {
            beforeValidate: [
              ({ value }) =>
                typeof value === 'string' ? value.toUpperCase().replace(/\s+/g, '') : value,
            ],
          },
          validate: (v: string | null | undefined) =>
            v && /^[A-Z0-9_-]{3,40}$/.test(v)
              ? true
              : 'Usá de 3 a 40 letras, números o guiones, sin espacios.',
        },
        {
          name: 'type',
          label: 'Beneficio',
          type: 'select',
          required: true,
          defaultValue: 'percent',
          options: [
            { label: '% de descuento', value: 'percent' },
            { label: 'Monto fijo (ARS)', value: 'fixed' },
            { label: 'Envío gratis', value: 'shipping' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'value',
          label: 'Valor',
          type: 'number',
          min: 1,
          admin: {
            width: '33%',
            condition: (d) => d?.type !== 'shipping',
            description: 'Porcentaje o pesos, según el beneficio.',
          },
          validate: (v: number | null | undefined, { siblingData }: { siblingData: unknown }) => {
            const { type } = siblingData as { type?: string }
            if (type === 'shipping') return true
            if (typeof v !== 'number' || v <= 0) return 'Ingresá el valor.'
            return type === 'percent' && v > 90 ? 'El máximo es 90 %.' : true
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'minTotal',
          label: 'Compra mínima (ARS)',
          type: 'number',
          min: 0,
          admin: { width: '34%', description: 'Vacío = sin mínimo.' },
        },
        {
          name: 'usageLimit',
          label: 'Límite de usos',
          type: 'number',
          min: 1,
          admin: { width: '33%', description: 'Vacío = sin límite.' },
        },
        {
          name: 'used',
          label: 'Usos',
          type: 'number',
          defaultValue: 0,
          admin: { width: '33%', readOnly: true },
        },
      ],
    },
    {
      name: 'enabled',
      label: 'Activo',
      type: 'checkbox',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'startsAt',
      label: 'Desde',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'endsAt',
      label: 'Hasta',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
}
