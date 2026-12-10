import { X } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TrackedAnchor } from '@/components/analytics/TrackedAnchor'
import { FilterDrawer, SortSelect, TrackList } from '@/components/shop/ShopControls'
import { Pagination } from '@/components/shop/Pagination'
import { ShopProductCard } from '@/components/shop/ShopProductCard'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { buttonVariants } from '@/components/ui/button-variants'
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon'
import { cn } from '@/lib/cn'
import { getProductCategories, getProducts, parentCategoryId } from '@/lib/data/catalog'
import { getSiteSettings } from '@/lib/data/globals'
import { ROUTES } from '@/lib/routes'
import { buildMetadata } from '@/lib/seo/metadata'
import { categoryIds, storeCategoryTree, type CategoryNode } from '@/lib/shop/catalog'
import { getShopConfig, toShopProduct, type ShopProduct } from '@/lib/shop/config'
import { formatPrice } from '@/lib/shop/pricing'
import { matchesSearch } from '@/lib/shop/search'
import { getWhatsAppConfig, whatsappUrl } from '@/lib/whatsapp'

type Search = {
  categoria?: string
  oferta?: string
  min?: string
  max?: string
  orden?: string
  q?: string
  pagina?: string
}
type Props = { searchParams: Promise<Search> }

const SORTS = [
  { value: 'destacados', label: 'Destacados' },
  { value: 'menor', label: 'Menor precio' },
  { value: 'mayor', label: 'Mayor precio' },
  { value: 'oferta', label: 'Mayor descuento' },
  { value: 'nombre', label: 'Nombre A-Z' },
] as const

/** Productos por página: se acomodan parejo en 2, 3 y 4 columnas. */
const PAGE_SIZE = 24

const one = (v: unknown) => (typeof v === 'string' ? v : undefined)
const num = (v: unknown) => {
  const n = Number((one(v) ?? '').replace(/\D/g, ''))
  return Number.isFinite(n) && n > 0 ? n : null
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [sp, categories] = await Promise.all([searchParams, getProductCategories()])
  const category = categories.find((c) => c.slug === sp.categoria) ?? null
  // Las subcategorías repiten nombres ("Modena", "Con vidrio"): se nombran con su categoría.
  const parentId = category ? parentCategoryId(category) : null
  const parent = parentId ? categories.find((c) => c.id === parentId) : null
  const categoryName = category
    ? parent
      ? `${parent.name} ${category.name.toLowerCase()}`
      : category.name
    : null
  // Solo la tienda y sus categorías se indexan; búsqueda, filtros y orden son variantes.
  const filtered = Object.entries(sp).some(
    ([k, v]) => v && k !== 'categoria' && k !== 'pagina' && !(k === 'orden' && v === 'destacados'),
  )
  // Cada página del listado es su propia dirección canónica (?pagina=2…).
  const page = num(sp.pagina)
  const canonical = new URLSearchParams({
    ...(category ? { categoria: category.slug } : {}),
    ...(page && page > 1 ? { pagina: String(page) } : {}),
  }).toString()
  return buildMetadata({
    path: ROUTES.shop,
    canonicalPath: canonical ? `${ROUTES.shop}?${canonical}` : ROUTES.shop,
    noIndex: filtered,
    title: categoryName
      ? `${categoryName}: precios y compra online`
      : 'Tienda online de aberturas de aluminio',
    description: categoryName
      ? `Comprá ${categoryName.toLowerCase()} online con precio final, cuotas sin interés y descuento en efectivo. ${category?.description ?? ''}`
          .trim()
          .slice(0, 158)
      : 'Comprá online ventanas, puertas, mamparas y rejas directo de fábrica: precio final, cuotas sin interés, descuento en efectivo y retiro o envío.',
  })
}

function sortProducts(list: ShopProduct[], order: string): ShopProduct[] {
  const available = (p: ShopProduct) => Number(p.availability !== 'out_of_stock')
  return [...list].sort((a, b) => {
    const stock = available(b) - available(a)
    if (stock) return stock
    if (order === 'menor') return a.price.list - b.price.list
    if (order === 'mayor') return b.price.list - a.price.list
    if (order === 'oferta') return b.price.offPercent - a.price.offPercent
    if (order === 'nombre') return a.name.localeCompare(b.name, 'es')
    return Number(b.featured) - Number(a.featured)
  })
}

/** Tienda: todo el catálogo con precio, filtros y orden. */
export default async function ShopPage({ searchParams }: Props) {
  const raw = await searchParams
  const sp: Search = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, one(v)])) as Search
  const search = sp.q?.trim().slice(0, 80) || undefined
  const [config, categories, docs, site] = await Promise.all([
    getShopConfig(),
    getProductCategories(),
    // Un producto por medida: el catálogo completo puede tener cientos de productos.
    getProducts({ shop: true, limit: 2000 }),
    getSiteSettings(),
  ])
  // Tienda cerrada: queda el catálogo sin compra.
  if (!config.enabled) redirect(ROUTES.products)

  const all = docs
    .filter((d) => {
      if (!search) return true
      const category = d.category && typeof d.category === 'object' ? d.category.name : null
      const line = d.line && typeof d.line === 'object' ? d.line.name : null
      return matchesSearch(search, [d.name, category, line, d.shortDescription])
    })
    .flatMap((d) => toShopProduct(d, config) ?? [])
  const tree = storeCategoryTree(categories, all)

  // Categoría activa: principal o subcategoría.
  const activeTop =
    tree.find((c) => c.slug === sp.categoria || c.children.some((s) => s.slug === sp.categoria)) ??
    null
  const activeSub = activeTop?.children.find((s) => s.slug === sp.categoria) ?? null
  const scope = activeSub ? [activeSub.id] : activeTop ? categoryIds(activeTop) : null
  const inScope = all.filter(
    (p) => !scope || (p.categoryId !== null && scope.includes(p.categoryId)),
  )

  const onOffer = (p: ShopProduct) => p.price.offPercent > 0 || p.promo !== null
  const offers = inScope.filter(onOffer).length
  const offer = sp.oferta === '1' && offers > 0
  const min = num(sp.min)
  const max = num(sp.max)
  const order = SORTS.some((s) => s.value === sp.orden) ? sp.orden! : 'destacados'

  const products = sortProducts(
    inScope.filter(
      (p) =>
        (!offer || onOffer(p)) && (!min || p.price.list >= min) && (!max || p.price.list <= max),
    ),
    order,
  )
  const countIn = (node: CategoryNode | { id: number }) => {
    const ids = categoryIds(node)
    return all.filter((p) => p.categoryId !== null && ids.includes(p.categoryId)).length
  }

  // Cambiar un filtro, la categoría o el orden vuelve a la página 1.
  const hrefWith = (patch: Partial<Search>) => {
    const next: Search = { ...sp, pagina: undefined, ...patch }
    if (next.pagina === '1') next.pagina = undefined
    const qs = new URLSearchParams(
      Object.entries(next).filter(([, v]) => v) as [string, string][],
    ).toString()
    return qs ? `${ROUTES.shop}?${qs}` : ROUTES.shop
  }
  const applied: { label: string; href: string }[] = [
    ...(search ? [{ label: `“${search}”`, href: hrefWith({ q: undefined }) }] : []),
    ...(offer ? [{ label: 'En oferta', href: hrefWith({ oferta: undefined }) }] : []),
    ...(min || max
      ? [
          {
            label:
              min && max
                ? `${formatPrice(min)} a ${formatPrice(max)}`
                : min
                  ? `Desde ${formatPrice(min)}`
                  : `Hasta ${formatPrice(max!)}`,
            href: hrefWith({ min: undefined, max: undefined }),
          },
        ]
      : []),
  ]

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE))
  // Página que ya no existe (menos productos que antes): a la última.
  if ((num(sp.pagina) ?? 1) > totalPages)
    redirect(hrefWith({ pagina: totalPages > 1 ? String(totalPages) : undefined }))
  const page = num(sp.pagina) ?? 1
  const pageProducts = products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  // Al cambiar de página se vuelve al principio del listado.
  const pageHref = (n: number) => `${hrefWith({ pagina: n > 1 ? String(n) : undefined })}#listado`

  const title = search
    ? `Resultados para “${search}”`
    : activeTop && activeSub
      ? `${activeTop.name} · ${activeSub.name}`
      : (activeTop?.name ?? (offer ? 'Ofertas' : 'Todos los productos'))
  const wa = whatsappUrl(
    getWhatsAppConfig(site),
    'Hola PIRCAS, necesito una abertura en una medida especial. ¿Me pasan el precio?',
  )
  const label = 'mb-2 block text-sm font-semibold'
  const option = (active: boolean, sub = false) =>
    cn(
      'flex min-h-10 items-center justify-between gap-3 text-sm hover:text-brand',
      sub && 'pl-4 text-[0.8125rem]',
      active ? 'font-semibold text-brand' : 'font-normal',
    )
  const hidden = (keys: (keyof Search)[]) =>
    keys.map((k) => (sp[k] ? <input key={k} type="hidden" name={k} value={sp[k]} /> : null))

  const filters = (
    <div className="flex flex-col gap-6 divide-y divide-line [&>*+*]:pt-6">
      <nav aria-label="Categorías">
        <span className={label}>Categorías</span>
        <ul>
          <li>
            <Link
              href={hrefWith({ categoria: undefined })}
              aria-current={!activeTop ? 'true' : undefined}
              className={option(!activeTop)}
            >
              Todas <span className="text-xs font-normal text-muted">{all.length}</span>
            </Link>
          </li>
          {tree.map((c) => {
            const open = activeTop?.id === c.id
            return (
              <li key={c.id}>
                <Link
                  href={hrefWith({ categoria: c.slug })}
                  aria-current={open && !activeSub ? 'true' : undefined}
                  className={option(open && !activeSub)}
                >
                  {c.name}
                  <span className="text-xs font-normal text-muted">{countIn(c)}</span>
                </Link>
                {open &&
                  c.children.map((s) => (
                    <Link
                      key={s.id}
                      href={hrefWith({ categoria: s.slug })}
                      aria-current={activeSub?.id === s.id ? 'true' : undefined}
                      className={option(activeSub?.id === s.id, true)}
                    >
                      {s.name}
                      <span className="text-xs font-normal text-muted">{countIn(s)}</span>
                    </Link>
                  ))}
              </li>
            )
          })}
        </ul>
      </nav>

      {offers > 0 && (
        <div>
          <Link
            href={hrefWith({ oferta: offer ? undefined : '1' })}
            aria-current={offer ? 'true' : undefined}
            className={option(offer)}
          >
            <span className="font-semibold text-success">En oferta</span>
            <span className="text-xs font-normal text-muted">{offers}</span>
          </Link>
        </div>
      )}

      <form action={ROUTES.shop}>
        <span className={label}>Precio</span>
        {hidden(['categoria', 'oferta', 'orden', 'q'])}
        <div className="flex items-center gap-2">
          {(
            [
              ['min', 'Mínimo', min],
              ['max', 'Máximo', max],
            ] as const
          ).map(([name, text, value]) => (
            <input
              key={name}
              name={name}
              aria-label={`Precio ${text.toLowerCase()}`}
              inputMode="numeric"
              defaultValue={value ?? ''}
              placeholder={text}
              className="h-11 w-full min-w-0 border border-line-strong bg-white px-3 text-base font-normal outline-none focus:border-brand lg:text-sm"
            />
          ))}
          <button
            type="submit"
            aria-label="Aplicar precio"
            className="h-11 shrink-0 bg-ink px-4 text-sm font-semibold text-white hover:bg-brand"
          >
            OK
          </button>
        </div>
      </form>
    </div>
  )

  const chips = activeTop?.children.length
    ? [{ id: 0, name: 'Todas', slug: activeTop.slug }, ...activeTop.children]
    : !activeTop && !search
      ? tree
      : []

  return (
    <section className="bg-paper pt-4 pb-section-sm lg:pt-8">
      <TrackList
        name={title}
        items={pageProducts.map((p) => ({
          item_id: String(p.id),
          item_name: p.name,
          item_category: p.category ?? undefined,
          price: p.price.list,
          quantity: 1,
        }))}
      />
      <div className="container-site flex flex-col gap-4 lg:gap-6">
        <div className="hidden sm:block">
          <Breadcrumbs
            items={[
              { name: 'Tienda', path: ROUTES.shop },
              ...(activeTop
                ? [{ name: activeTop.name, path: `${ROUTES.shop}?categoria=${activeTop.slug}` }]
                : []),
              ...(activeSub
                ? [{ name: activeSub.name, path: `${ROUTES.shop}?categoria=${activeSub.slug}` }]
                : []),
            ]}
          />
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h1 className="text-[clamp(1.5rem,1.2rem+1.4vw,2.5rem)] leading-tight tracking-[-0.02em]">
            {title}
          </h1>
          <p className="text-sm font-normal text-muted" aria-live="polite">
            {products.length} {products.length === 1 ? 'producto' : 'productos'}
            {totalPages > 1 &&
              ` · ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + pageProducts.length}`}
          </p>
        </div>

        {/* Celular: categorías o subcategorías en fila. */}
        {chips.length > 0 && (
          <ul className="-mx-gutter flex [scrollbar-width:none] gap-2 overflow-x-auto px-gutter lg:hidden">
            {chips.map((s) => {
              const active = s.id === 0 ? !activeSub : activeSub?.id === s.id
              return (
                <li key={s.id} className="shrink-0">
                  <Link
                    href={hrefWith({ categoria: s.slug })}
                    aria-current={activeTop && active ? 'true' : undefined}
                    className={cn(
                      'flex min-h-10 items-center border px-3.5 text-sm whitespace-nowrap',
                      activeTop && active
                        ? 'border-ink bg-ink font-semibold text-white'
                        : 'border-line-strong bg-white font-normal',
                    )}
                  >
                    {s.name}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}

        <div className="grid items-start gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-10">
          <aside
            aria-label="Filtros"
            className="sticky top-[calc(var(--spacing-header)+1.5rem)] hidden max-h-[calc(100svh-var(--spacing-header)-3rem)] [scrollbar-width:thin] overflow-y-auto pr-3 lg:block"
          >
            {filters}
          </aside>

          <div
            id="listado"
            className="flex min-w-0 scroll-mt-[calc(var(--spacing-header)+1rem)] flex-col gap-3 sm:gap-4"
          >
            <div className="flex items-center gap-2 lg:justify-end">
              <FilterDrawer active={applied.length} total={products.length}>
                {filters}
              </FilterDrawer>
              <SortSelect options={SORTS} value={order} />
            </div>
            {applied.length > 0 && (
              <ul className="flex flex-wrap items-center gap-2">
                {applied.map((a) => (
                  <li key={a.label}>
                    <Link
                      href={a.href}
                      className="flex min-h-9 items-center gap-1.5 bg-stone px-3 text-[0.8125rem] font-normal hover:bg-line"
                      aria-label={`Quitar filtro ${a.label}`}
                    >
                      {a.label} <X aria-hidden="true" className="size-3.5" />
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={ROUTES.shop}
                    className="text-[0.8125rem] font-normal text-muted underline underline-offset-4"
                  >
                    Limpiar todo
                  </Link>
                </li>
              </ul>
            )}

            {products.length ? (
              <ul className="-mx-2 grid grid-cols-2 gap-2 sm:mx-0 sm:gap-3 md:grid-cols-3 2xl:grid-cols-4">
                {pageProducts.map((product, i) => (
                  <li key={product.id}>
                    <ShopProductCard product={product} priority={i < 4} />
                  </li>
                ))}
              </ul>
            ) : null}
            {products.length ? (
              <Pagination page={page} totalPages={totalPages} href={pageHref} />
            ) : (
              <div className="flex flex-col items-start gap-4 border border-line bg-white p-6 sm:p-8">
                <p className="text-base font-normal text-muted">
                  No encontramos productos con esa búsqueda.
                </p>
                <Link
                  href={ROUTES.shop}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  Ver todos los productos
                </Link>
              </div>
            )}

            {wa && (
              <TrackedAnchor
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                event="whatsapp_click"
                params={{ location: 'shop_custom_measure' }}
                className="mt-2 flex items-center gap-4 border border-line-strong bg-white p-4 hover:border-ink sm:p-5"
              >
                <WhatsAppIcon className="size-9 shrink-0 text-whatsapp" />
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">¿No encontrás tu medida?</span>
                  <span className="text-sm font-normal text-muted">
                    Fabricamos a medida. Pasanos el ancho y el alto por WhatsApp.
                  </span>
                </span>
              </TrackedAnchor>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
