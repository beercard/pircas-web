import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { isPopulated } from '@/lib/data/populated'
import { pendingProducts } from '@/lib/shop/pending'
import { DEFAULT_VAT_PERCENT } from '@/lib/shop/pricing'

import { PricesTable, type PriceProduct } from './PricesTable'

/** Pantalla "Actualizar precios": todos los precios en una tabla, con ajuste por porcentaje. */
export async function PricesView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const { payload, user } = req
  if (!user) redirect(`${payload.config.routes.admin}/login`)

  const [{ docs }, settings, pending] = await Promise.all([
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
    pendingProducts(payload),
  ])
  const changed = new Set(pending.changed.map((p) => p.id))

  const products: PriceProduct[] = docs.map((p) => ({
    id: p.id,
    name: p.name,
    category: isPopulated(p.category) ? p.category.name : 'Sin categoría',
    pending: changed.has(p.id),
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
          Editá los precios en la tabla o ajustá muchos juntos por porcentaje. Son los precios{' '}
          <strong>publicados, sin IVA</strong>; al lado ves el precio final que se muestra en la
          tienda.
        </p>
        {pending.changed.length > 0 && (
          <div className="pp__warn" role="status">
            <strong>
              {pending.changed.length === 1
                ? '1 producto tiene cambios sin publicar'
                : `${pending.changed.length} productos tienen cambios sin publicar`}
            </strong>
            <p>
              Lo que se ve en la tabla y en la web es lo <strong>publicado</strong>. Para que los
              cambios guardados se vean en la tienda, abrí cada producto y tocá{' '}
              <strong>Publicar cambios</strong>. Mientras tanto, acá no se pueden editar.
            </p>
            <ul>
              {pending.changed.map((p) => (
                <li key={p.id}>
                  <a href={`${payload.config.routes.admin}/collections/products/${p.id}`}>
                    {p.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        <PricesTable
          products={products}
          vat={settings.vatPercent ?? DEFAULT_VAT_PERCENT}
          adminRoute={payload.config.routes.admin}
        />
      </Gutter>
    </DefaultTemplate>
  )
}
