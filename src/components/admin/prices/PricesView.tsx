import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { isPopulated } from '@/lib/data/populated'
import { DEFAULT_VAT_PERCENT } from '@/lib/shop/pricing'

import { PricesTable, type PriceProduct } from './PricesTable'

/** Pantalla "Actualizar precios": todos los precios en una tabla, con ajuste por porcentaje. */
export async function PricesView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const { payload, user } = req
  if (!user) redirect(`${payload.config.routes.admin}/login`)

  const [{ docs }, settings] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { 'shop.enabled': { equals: true } },
      sort: 'order',
      depth: 1,
      limit: 500,
      overrideAccess: false,
      user,
    }),
    payload.findGlobal({ slug: 'shop-settings', depth: 0 }),
  ])

  const products: PriceProduct[] = docs.map((p) => ({
    id: p.id,
    name: p.name,
    category: isPopulated(p.category) ? p.category.name : 'Sin categoría',
    price: p.shop?.price ?? null,
    salePrice: p.shop?.salePrice ?? null,
    variants: (p.shop?.variants ?? []).map((v) => ({
      id: v.id ?? '',
      label: [v.measure, v.color === 'blanco' ? 'Blanco' : v.color === 'negro' ? 'Negro' : null]
        .concat(v.option ?? null)
        .filter(Boolean)
        .join(' · '),
      price: v.price,
      salePrice: v.salePrice ?? null,
    })),
  }))

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      visibleEntities={{
        collections: visibleEntities?.collections,
        globals: visibleEntities?.globals,
      }}
      viewActions={[]}
    >
      <Gutter className="pp">
        <h1>Actualizar precios</h1>
        <p className="pp__lead">
          Editá los precios en la tabla o ajustá muchos juntos por porcentaje. Son precios{' '}
          <strong>sin IVA</strong>; al lado ves el precio final que se muestra en la tienda.
        </p>
        <PricesTable
          products={products}
          vat={settings.vatPercent ?? DEFAULT_VAT_PERCENT}
          adminRoute={payload.config.routes.admin}
        />
      </Gutter>
    </DefaultTemplate>
  )
}
