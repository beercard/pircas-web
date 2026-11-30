import type { CollectionConfig } from 'payload'

import { authenticated } from '@/access'
import { revalidateCollectionHooks } from '@/hooks/revalidate'
import { PROMOTION_TYPES } from '@/lib/shop/promotions'

type Data = { type?: string; scope?: string; take?: number; pay?: number; startsAt?: string }

/** Promociones automáticas de la tienda: % OFF, 2x1 / 3x2 / 3x1 y segunda unidad. */
export const Promotions: CollectionConfig<'promotions'> = {
  slug: 'promotions',
  labels: { singular: 'Promoción', plural: 'Promociones' },
  admin: {
    group: 'Ventas',
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'scope', 'enabled', 'startsAt', 'endsAt'],
    description:
      'Se aplican solas en la tienda, sin código. Si a un producto le tocan varias, vale la de mayor prioridad (no se acumulan entre sí).',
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
          name: 'name',
          label: 'Nombre (solo para el equipo)',
          type: 'text',
          required: true,
          admin: { width: '60%', placeholder: 'Ej: Hot Sale ventanas' },
        },
        {
          name: 'type',
          label: 'Tipo de promoción',
          type: 'select',
          required: true,
          defaultValue: 'percent',
          options: PROMOTION_TYPES.map((o) => ({ ...o })),
          admin: { width: '40%' },
        },
      ],
    },
    {
      name: 'percent',
      label: '% de descuento',
      type: 'number',
      min: 1,
      max: 100,
      validate: (v: number | null | undefined, { siblingData }: { siblingData: unknown }) => {
        const { type } = siblingData as Data
        if (type === 'nxm') return true
        if (typeof v !== 'number' || v < 1) return 'Ingresá el porcentaje.'
        return v <= (type === 'percent' ? 90 : 100) ? true : 'El máximo es 90 %.'
      },
      admin: {
        condition: (d) => d?.type !== 'nxm',
        description:
          'En "Segunda unidad", es el descuento de la segunda (ej: 50 = la segunda a mitad de precio).',
      },
    },
    {
      type: 'row',
      admin: { condition: (d) => d?.type === 'nxm' },
      fields: [
        {
          name: 'take',
          label: 'Lleva',
          type: 'number',
          min: 2,
          max: 20,
          defaultValue: 2,
          admin: { width: '50%', description: '2x1 = lleva 2. 3x2 = lleva 3. 3x1 = lleva 3.' },
        },
        {
          name: 'pay',
          label: 'Paga',
          type: 'number',
          min: 1,
          max: 19,
          defaultValue: 1,
          validate: (v: number | null | undefined, { siblingData }: { siblingData: unknown }) => {
            const { type, take } = siblingData as Data
            if (type !== 'nxm') return true
            return typeof v === 'number' && v >= 1 && v < (take ?? 0)
              ? true
              : 'Tiene que ser menor que lo que lleva.'
          },
          admin: { width: '50%', description: '2x1 = paga 1. 3x2 = paga 2. 3x1 = paga 1.' },
        },
      ],
    },
    {
      name: 'mix',
      label: 'Combinar productos distintos de la promoción',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        condition: (d) => d?.type !== 'percent',
        description:
          'Activado: suman unidades de cualquier producto de la promo (se bonifica la más barata). Desactivado: tienen que ser del mismo producto.',
      },
    },
    {
      name: 'scope',
      label: '¿A qué se aplica?',
      type: 'radio',
      required: true,
      defaultValue: 'all',
      options: [
        { label: 'Toda la tienda', value: 'all' },
        { label: 'Categorías', value: 'categories' },
        { label: 'Líneas', value: 'lines' },
        { label: 'Productos elegidos', value: 'products' },
      ],
    },
    {
      name: 'categories',
      label: 'Categorías',
      type: 'relationship',
      relationTo: 'product-categories',
      hasMany: true,
      admin: {
        condition: (d) => d?.scope === 'categories',
        description: 'Una categoría principal incluye sus subcategorías.',
      },
    },
    {
      name: 'lines',
      label: 'Líneas',
      type: 'relationship',
      relationTo: 'product-lines',
      hasMany: true,
      admin: { condition: (d) => d?.scope === 'lines' },
    },
    {
      name: 'products',
      label: 'Productos',
      type: 'relationship',
      relationTo: 'products',
      hasMany: true,
      admin: { condition: (d) => d?.scope === 'products' },
    },
    {
      name: 'enabled',
      label: 'Activada',
      type: 'checkbox',
      defaultValue: true,
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'startsAt',
      label: 'Desde',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Vacío = ya.',
      },
    },
    {
      name: 'endsAt',
      label: 'Hasta',
      type: 'date',
      validate: (
        v: Date | string | null | undefined,
        { siblingData }: { siblingData: unknown },
      ) => {
        const { startsAt } = siblingData as Data
        return !v || !startsAt || new Date(v) > new Date(startsAt)
          ? true
          : 'Tiene que ser posterior a "Desde".'
      },
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Vacío = sin vencimiento.',
      },
    },
    {
      name: 'label',
      label: 'Texto del cartel',
      type: 'text',
      maxLength: 30,
      admin: {
        position: 'sidebar',
        description: 'Se ve sobre la foto. Vacío = automático ("2x1", "20% OFF"…).',
      },
    },
    {
      name: 'priority',
      label: 'Prioridad',
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar', description: 'La más alta gana.' },
    },
  ],
  hooks: revalidateCollectionHooks('promotions'),
}
