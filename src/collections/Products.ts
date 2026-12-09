import type { CollectionConfig } from 'payload'

import { authenticated, publishedOrAuthenticated } from '@/access'
import { factsField } from '@/fields/facts'
import { bulletListField, galleryField, imageField, specsField } from '@/fields/gallery'
import { defaultEditor } from '@/fields/richText'
import { featuredField, orderField, slug } from '@/fields/slug'
import { revalidateCollectionHooks } from '@/hooks/revalidate'
import { watermarkMedia } from '@/lib/media/watermark'
import { previewPathFor } from '@/lib/preview'
import { bulkPricesEndpoint } from '@/lib/shop/bulk-prices'
import { importProductsEndpoint } from '@/lib/shop/import/endpoint'
import { pendingProductsEndpoint } from '@/lib/shop/pending'
import { AVAILABILITY } from '@/lib/shop/options'

/** El precio promocional tiene que ser menor que el normal. */
const menorQuePrecio = (
  value: number | null | undefined,
  { siblingData }: { siblingData: unknown },
) => {
  const price = (siblingData as { price?: number | null } | undefined)?.price
  if (typeof value !== 'number' || value === 0 || typeof price !== 'number') return true
  if (value >= price) return 'El precio promocional tiene que ser menor que el precio.'
  // Un promocional de menos del 10 % casi siempre es un error de tipeo (ej: 106 en lugar de
  // 106.750): mostraría "100% OFF" en la tienda.
  if (value < price * 0.1)
    return 'El precio promocional es menos del 10 % del precio: revisá que no falten ceros.'
  return true
}

export const Products: CollectionConfig<'products'> = {
  slug: 'products',
  labels: { singular: 'Producto', plural: 'Productos' },
  admin: {
    group: 'Catálogo',
    useAsTitle: 'name',
    defaultColumns: [
      'featuredImage',
      'name',
      'shop.price',
      'category',
      'shop.availability',
      'publishState',
    ],
    listSearchableFields: ['name', 'slug', 'shortDescription', 'shop.sku'],
    pagination: { defaultLimit: 50 },
    description: 'Ventanas, puertas, mamparas, vidrios, rejas y complementos.',
    livePreview: { url: ({ data }) => previewPathFor('products', data?.slug as string) },
    preview: (doc) => previewPathFor('products', doc?.slug as string),
  },
  defaultSort: 'order',
  defaultPopulate: {
    name: true,
    slug: true,
    shortDescription: true,
    featuredImage: true,
    category: true,
    line: true,
    audience: true,
    benefits: true,
    quote: true,
    shop: true,
  },
  access: {
    read: publishedOrAuthenticated,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  endpoints: [bulkPricesEndpoint, pendingProductsEndpoint, importProductsEndpoint],
  fields: [
    // Pestañas a la vista (sin secciones plegadas): lo que más se edita va primero.
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Textos y fotos',
          description:
            'Lo principal del producto: nombre, descripciones y fotos. Cambiá lo que necesites y tocá "Publicar cambios" arriba a la derecha.',
          fields: [
            {
              name: 'name',
              label: 'Nombre del producto',
              type: 'text',
              required: true,
              localized: true,
              admin: {
                placeholder: 'Ej: Ventana corrediza',
                components: { Cell: '@/components/admin/ThumbnailCell#TitleCell' },
              },
            },
            {
              name: 'shortDescription',
              label: 'Descripción corta',
              type: 'textarea',
              localized: true,
              admin: {
                placeholder: 'Una o dos oraciones: qué es y para qué sirve.',
                description: 'Se muestra en tarjetas, listados y buscadores.',
              },
            },
            {
              name: 'description',
              label: 'Descripción completa',
              admin: {
                description:
                  'Texto largo que se muestra debajo de las fotos en la página del producto.',
              },
              type: 'richText',
              editor: defaultEditor,
              localized: true,
            },
            imageField({
              name: 'featuredImage',
              label: 'Foto principal',
              listThumbnail: true,
              hint: 'La que se ve en tarjetas y listados. Horizontal, idealmente 1600 px de ancho. Sin foto, la tienda muestra una imagen genérica.',
            }),
            galleryField({ label: 'Más fotos' }),
            imageField({
              name: 'merchantImage',
              label: 'Foto para Google Shopping (opcional)',
              hint: 'Solo si la foto principal tiene el logo de Pircas: Google Shopping rechaza fotos con logos o textos encima. Subí acá la misma foto sin logo (no se le pone marca de agua).',
            }),
          ],
        },
        {
          label: 'Precios y medidas',
          description:
            'Precio, oferta, medidas, colores y accesorios. Cargá los precios finales, con IVA incluido: la tienda los muestra tal cual. Para promos (2x1, 3x2, % de descuento) usá "Promociones" en el menú.',
          fields: [
            {
              name: 'shop',
              label: 'Tienda',
              type: 'group',
              fields: [
                {
                  name: 'enabled',
                  label: 'Vender en la tienda online',
                  type: 'checkbox',
                  defaultValue: false,
                  index: true,
                },
                {
                  type: 'row',
                  admin: { condition: (_, s) => Boolean(s?.enabled) },
                  fields: [
                    {
                      name: 'price',
                      label: 'Precio final (ARS)',
                      type: 'number',
                      min: 0,
                      index: true,
                      admin: {
                        width: '34%',
                        description:
                          'Para productos de una sola medida. Si cargás "Medidas y precios" abajo, este precio no se usa.',
                        components: { Cell: '@/components/admin/PriceCell#PriceCell' },
                      },
                      validate: (
                        value: number | null | undefined,
                        {
                          siblingData,
                        }: { siblingData: { enabled?: boolean; variants?: unknown[] } },
                      ) =>
                        !siblingData?.enabled ||
                        (typeof value === 'number' && value > 0) ||
                        (siblingData.variants?.length ?? 0) > 0
                          ? true
                          : 'Ingresá el precio, o cargá las medidas con su precio.',
                    },
                    {
                      name: 'salePrice',
                      label: 'Precio promocional (ARS)',
                      type: 'number',
                      min: 0,
                      admin: {
                        width: '33%',
                        description: 'Opcional. Se muestra el precio anterior tachado y el % OFF.',
                      },
                      validate: menorQuePrecio,
                    },
                    {
                      name: 'sku',
                      label: 'Código (SKU)',
                      type: 'text',
                      admin: { width: '33%', description: 'Opcional. Tu código interno.' },
                    },
                  ],
                },
                {
                  type: 'row',
                  admin: { condition: (_, s) => Boolean(s?.enabled) },
                  fields: [
                    {
                      name: 'measure',
                      label: 'Medida',
                      type: 'text',
                      admin: {
                        width: '50%',
                        placeholder: 'Ej: 1,50 × 1,10 m',
                        description:
                          'Para productos de una sola medida. Con "Medidas y precios" se completa sola.',
                      },
                    },
                    {
                      name: 'colors',
                      label: 'Colores',
                      type: 'select',
                      hasMany: true,
                      defaultValue: ['blanco', 'negro'],
                      options: [
                        { label: 'Blanco', value: 'blanco' },
                        { label: 'Negro', value: 'negro' },
                      ],
                      admin: { width: '50%', description: 'El cliente elige uno.' },
                    },
                  ],
                },
                {
                  name: 'variants',
                  label: 'Medidas y precios',
                  labels: { singular: 'Medida', plural: 'Medidas' },
                  type: 'array',
                  admin: {
                    condition: (_, s) => Boolean(s?.enabled),
                    initCollapsed: false,
                    description:
                      'Una fila por cada combinación que tiene precio propio: medida, color (si cambia el precio) y opción (por ejemplo "Reja 3/8" o "Con postigo"). Precios finales, con IVA incluido. El cliente elige la medida en la ficha del producto.',
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'measure',
                          label: 'Medida',
                          type: 'text',
                          required: true,
                          admin: { width: '18%', placeholder: 'Ej: 1,20 × 1,10 m' },
                        },
                        {
                          name: 'color',
                          label: 'Color',
                          type: 'select',
                          options: [
                            { label: 'Blanco', value: 'blanco' },
                            { label: 'Negro', value: 'negro' },
                          ],
                          admin: { width: '12%', description: 'Vacío = todos.' },
                        },
                        {
                          name: 'option',
                          label: 'Opción',
                          type: 'text',
                          admin: { width: '16%', description: 'Vacío = sin opciones.' },
                        },
                        {
                          name: 'price',
                          label: 'Precio final',
                          type: 'number',
                          required: true,
                          min: 1,
                          admin: { width: '14%' },
                        },
                        {
                          name: 'salePrice',
                          label: 'Promocional',
                          type: 'number',
                          min: 0,
                          admin: { width: '14%' },
                          validate: menorQuePrecio,
                        },
                        {
                          name: 'availability',
                          label: 'Disponibilidad',
                          type: 'select',
                          options: [
                            { label: 'Stock', value: 'in_stock' },
                            { label: 'A pedido', value: 'made_to_order' },
                          ],
                          admin: { width: '14%', description: 'Vacío = la del producto.' },
                        },
                        {
                          name: 'soldOut',
                          label: 'Sin stock',
                          type: 'checkbox',
                          defaultValue: false,
                          admin: { width: '12%' },
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'row',
                  admin: { condition: (_, s) => Boolean(s?.enabled && s?.variants?.length) },
                  fields: [
                    {
                      name: 'optionLabel',
                      label: 'Nombre de la opción',
                      type: 'text',
                      admin: {
                        width: '50%',
                        placeholder: 'Ej: Reja, Postigo',
                        description: 'Título del selector de "Opción" en la ficha.',
                      },
                    },
                  ],
                },
                {
                  name: 'choices',
                  label: 'Otras elecciones (sin cambio de precio)',
                  labels: { singular: 'Elección', plural: 'Elecciones' },
                  type: 'array',
                  maxRows: 4,
                  admin: {
                    condition: (_, s) => Boolean(s?.enabled),
                    initCollapsed: true,
                    description:
                      'Lo que el cliente elige y no cambia el precio. Ej: Giro → Derecha, Izquierda. Vidrio → Repartido, Entero.',
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'label',
                          label: 'Título',
                          type: 'text',
                          required: true,
                          admin: { width: '35%' },
                        },
                        {
                          name: 'values',
                          label: 'Valores',
                          type: 'text',
                          hasMany: true,
                          required: true,
                          admin: { width: '65%', description: 'Escribí cada valor y Enter.' },
                        },
                      ],
                    },
                  ],
                },
                {
                  name: 'accessories',
                  label: 'Accesorios opcionales',
                  labels: { singular: 'Accesorio', plural: 'Accesorios' },
                  type: 'array',
                  admin: {
                    condition: (_, s) => Boolean(s?.enabled),
                    description:
                      'Para ventanas: celosía, mosquitero y reja. El cliente los suma si quiere; el precio se agrega al del producto.',
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'kind',
                          label: 'Accesorio',
                          type: 'select',
                          required: true,
                          options: [
                            { label: 'Celosía', value: 'celosia' },
                            { label: 'Mosquitero', value: 'mosquitero' },
                            { label: 'Reja', value: 'reja' },
                          ],
                          admin: { width: '50%' },
                        },
                        {
                          name: 'price',
                          label: 'Precio final (ARS)',
                          type: 'number',
                          required: true,
                          min: 0,
                          admin: { width: '50%' },
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'row',
                  admin: { condition: (_, s) => Boolean(s?.enabled) },
                  fields: [
                    {
                      name: 'transferDiscount',
                      label: '% descuento en efectivo',
                      type: 'number',
                      min: 0,
                      max: 90,
                      admin: { width: '50%', description: 'Vacío = el general.' },
                    },
                    {
                      name: 'installments',
                      label: 'Cuotas sin interés',
                      type: 'number',
                      min: 1,
                      max: 24,
                      admin: { width: '50%', description: 'Vacío = las generales.' },
                    },
                  ],
                },
                {
                  type: 'row',
                  admin: { condition: (_, s) => Boolean(s?.enabled) },
                  fields: [
                    {
                      name: 'availability',
                      label: 'Disponibilidad',
                      type: 'select',
                      defaultValue: 'available',
                      options: AVAILABILITY.map((o) => ({ ...o })),
                      admin: {
                        width: '50%',
                        description:
                          '"Sin stock" deja el producto a la vista pero no se puede comprar.',
                      },
                    },
                    {
                      name: 'deliveryTime',
                      label: 'Plazo de entrega',
                      type: 'text',
                      maxLength: 60,
                      admin: {
                        width: '50%',
                        placeholder: 'Ej: 10 a 15 días',
                        description: 'Vacío = el general de la tienda.',
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Más detalles',
          description: 'Opcional: datos destacados, beneficios, usos y ficha técnica.',
          fields: [
            {
              name: 'audience',
              label: 'Pensado para',
              type: 'text',
              localized: true,
              admin: { placeholder: 'Ej: Duchas lineales y bañeras' },
            },
            factsField('facts', 'Datos destacados', 'Ej: "2–4" → "Hojas". Máximo 3.', 3),
            {
              ...bulletListField('configurations', 'Configuraciones disponibles', 'Configuración'),
              admin: {
                description: 'Ej: "2 hojas", "Con mosquitero", "Con reja".',
              },
            },
            bulletListField('benefits', 'Beneficios / ventajas', 'Beneficio'),
            {
              name: 'applicationsIntro',
              label: 'Dónde funciona mejor',
              type: 'textarea',
              localized: true,
            },
            bulletListField('applications', 'Aplicaciones', 'Aplicación'),
            imageField({ name: 'applicationImage', label: 'Foto de aplicación' }),
            {
              name: 'relatedProducts',
              label: 'También te puede interesar',
              type: 'relationship',
              relationTo: 'products',
              hasMany: true,
              maxRows: 8,
              filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
              admin: {
                description:
                  'Productos que se sugieren en la ficha. La importación de la planilla los completa con la columna "Productos afines". Vacío = productos de la misma categoría.',
              },
            },
            specsField('technicalSpecifications'),
            {
              name: 'datasheet',
              label: 'Ficha técnica (imagen o plano)',
              type: 'upload',
              relationTo: 'media',
            },
          ],
        },
        {
          label: 'Cotizador a medida',
          // El cotizador ya no está en el sitio: se conservan los datos, sin mostrarlos.
          admin: { condition: () => false },
          description:
            'Solo para productos que se cotizan por metro cuadrado en el cotizador a medida. Los productos de medida estándar no lo usan.',
          fields: [
            {
              name: 'quote',
              label: false,
              type: 'group',
              fields: [
                {
                  name: 'enabled',
                  label: 'Ofrecer en el cotizador',
                  type: 'checkbox',
                  defaultValue: false,
                },
                {
                  name: 'pricing',
                  label: 'Cálculo del precio',
                  type: 'radio',
                  defaultValue: 'line',
                  options: [
                    { label: 'Según la línea elegida (precio por m² de la línea)', value: 'line' },
                    { label: 'Precio propio por m² (ej: mamparas)', value: 'fixed' },
                  ],
                  admin: { condition: (_, s) => Boolean(s?.enabled) },
                },
                {
                  type: 'row',
                  admin: { condition: (_, s) => Boolean(s?.enabled) },
                  fields: [
                    {
                      name: 'pricePerM2',
                      label: 'Precio propio por m² (ARS)',
                      type: 'number',
                      min: 0,
                      admin: { width: '33%', condition: (_, s) => s?.pricing === 'fixed' },
                    },
                    {
                      name: 'multiplier',
                      label: 'Multiplicador del producto',
                      type: 'number',
                      defaultValue: 1,
                      min: 0.1,
                      max: 10,
                      admin: { width: '33%', step: 0.05, description: 'Ej: puertas 1.3 = +30 %.' },
                    },
                    {
                      name: 'secondSide',
                      label: 'Pide segundo lado (ej: mampara angular)',
                      type: 'checkbox',
                      admin: { width: '33%' },
                    },
                  ],
                },
                {
                  name: 'fixedDescription',
                  label: 'Descripción en el presupuesto',
                  type: 'text',
                  localized: true,
                  admin: {
                    description: 'Ej: "Modena · Paneles Klara". Solo para precio propio.',
                    condition: (_, s) => s?.pricing === 'fixed',
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    // --- Organización (columna derecha) ------------------------------------------------
    {
      name: 'category',
      label: 'Categoría',
      type: 'relationship',
      relationTo: 'product-categories',
      required: true,
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'line',
      label: 'Línea',
      type: 'relationship',
      relationTo: 'product-lines',
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Opcional (vidrios o rejas no pertenecen a una línea).',
      },
    },
    // Columna del listado: avisa si hay cambios guardados que todavía no están en la web.
    {
      name: 'publishState',
      label: 'Publicación',
      type: 'ui',
      admin: {
        components: {
          Field: false,
          Cell: '@/components/admin/PublishStateCell#PublishStateCell',
        },
      },
    },
    slug('name'),
    featuredField,
    orderField,
  ],
  hooks: (() => {
    const hooks = revalidateCollectionHooks('products', [
      'product-lines',
      'product-categories',
      'projects',
    ])
    return {
      ...hooks,
      afterChange: [
        // Al publicar, las fotos del producto reciben la marca de agua (una sola vez).
        async ({ doc, req, context }) => {
          if (doc?._status !== 'published' || context?.skipWatermark) return doc
          const idOf = (v: unknown) =>
            typeof v === 'number'
              ? v
              : v && typeof v === 'object'
                ? (v as { id?: number }).id
                : null
          const ids = [doc.featuredImage, ...(doc.gallery ?? []), doc.applicationImage]
            .map(idOf)
            .filter((id): id is number => typeof id === 'number')
          if (ids.length) await watermarkMedia(req.payload, ids)
          return doc
        },
        ...(hooks.afterChange ?? []),
      ],
    }
  })(),
  versions: { drafts: { autosave: { interval: 800 } }, maxPerDoc: 30 },
}
