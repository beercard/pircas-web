'use client'

import { ChevronDown, PackageSearch } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

import { CartButton } from '@/components/shop/CartButton'
import { SearchBox } from '@/components/shop/SearchBox'
import { BrandLogo } from '@/components/ui/Brand'
import { buttonVariants } from '@/components/ui/button-variants'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/lib/routes'
import type { CategoryNode } from '@/lib/shop/catalog'
import type { ShippingMethodConfig } from '@/lib/shop/pricing'

import { StoreMenu } from './StoreMenu'
import { isActivePath, type NavItem, type SimpleLink } from './nav-types'

type Props = {
  nav: NavItem[]
  cta: SimpleLink
  brandName: string
  logo: { url: string; width: number; height: number } | null
  /** Tienda abierta: buscador, categorías y carrito. */
  shop: { categories: CategoryNode[]; shipping: ShippingMethodConfig[] } | null
  /** Texto de la barra superior (promo de la tienda). */
  announcement?: string | null
}

const categoryHref = (slug: string) => `${ROUTES.shop}?categoria=${encodeURIComponent(slug)}`

function StoreLogo({ brandName, logo }: Pick<Props, 'brandName' | 'logo'>) {
  if (logo) {
    return (
      <Image
        src={logo.url}
        alt={brandName}
        width={logo.width}
        height={logo.height}
        priority
        className="h-9 w-auto lg:h-12"
      />
    )
  }
  return <BrandLogo size="lg" className="max-lg:origin-left max-lg:scale-[0.82]" />
}

/**
 * Encabezado de tienda: promo, logo + buscador + pedido + carrito, y categorías (desktop).
 * En celular el buscador ocupa su propia fila y el menú va en un panel.
 */
export function StoreHeader({ nav, cta, brandName, logo, shop, announcement }: Props) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const megaId = useId()

  // Cierra el menú al navegar (ajuste de estado durante el render, patrón recomendado por React).
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const openMega = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    setOpen(true)
  }
  const scheduleClose = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 140)
  }

  return (
    <>
      {announcement && (
        <p className="relative z-[61] bg-ink px-3 py-2 text-center text-[0.6875rem] leading-tight font-semibold text-white sm:text-xs">
          {announcement}
        </p>
      )}
      <header
        data-store-header
        className="site-header sticky top-0 z-[60] bg-paper text-ink shadow-[0_1px_0_var(--color-line)]"
      >
        <div className="container-site flex h-14 items-center justify-between gap-3 lg:h-20 lg:gap-8">
          <div className="flex items-center gap-1 lg:gap-0">
            <StoreMenu
              nav={nav}
              cta={
                shop
                  ? { href: ROUTES.shop, label: 'Ir a la tienda', external: false, newTab: false }
                  : cta
              }
              brandName={brandName}
              pathname={pathname}
              categories={shop?.categories ?? []}
            />
            <Link href="/" className="shrink-0" aria-label={`${brandName} — Inicio`}>
              <StoreLogo brandName={brandName} logo={logo} />
            </Link>
          </div>

          {shop && <SearchBox className="hidden max-w-[40rem] flex-1 lg:block" />}

          <div className="flex items-center gap-1 lg:gap-4">
            {shop ? (
              <>
                <Link
                  href={ROUTES.tracking}
                  className="hidden items-center gap-2 px-2 text-sm font-medium whitespace-nowrap hover:text-brand lg:flex"
                >
                  <PackageSearch aria-hidden="true" className="size-6" strokeWidth={1.6} />
                  Mi pedido
                </Link>
                <CartButton shipping={shop.shipping} />
              </>
            ) : (
              <Link
                href={cta.href}
                className={cn(
                  buttonVariants({ variant: 'primary', size: 'sm' }),
                  'hidden sm:inline-flex',
                )}
              >
                {cta.label}
              </Link>
            )}
          </div>
        </div>

        {shop && (
          <div data-header-search className="container-site h-12 pb-1 lg:hidden">
            <SearchBox />
          </div>
        )}

        <nav aria-label="Principal" className="hidden border-t border-line lg:block">
          <ul className="container-site flex h-11 items-stretch gap-7 text-sm">
            {shop && shop.categories.length > 0 && (
              <li className="flex" onMouseEnter={openMega} onMouseLeave={scheduleClose}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={megaId}
                  onClick={() => setOpen((o) => !o)}
                  className={cn(
                    'flex items-center gap-1.5 font-semibold hover:text-brand',
                    open && 'text-brand',
                  )}
                >
                  Categorías
                  <ChevronDown
                    aria-hidden="true"
                    className={cn('size-4 transition-transform', open && 'rotate-180')}
                  />
                </button>
              </li>
            )}
            {nav.map((item) => {
              const active = isActivePath(pathname, item.href)
              return (
                <li key={`${item.href}-${item.label}`} className="flex">
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    target={item.newTab ? '_blank' : undefined}
                    className={cn(
                      'flex items-center border-b-2 whitespace-nowrap hover:text-brand',
                      active ? 'border-brand text-brand' : 'border-transparent font-normal',
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {shop && open && (
          <div
            id={megaId}
            onMouseEnter={openMega}
            onMouseLeave={scheduleClose}
            className="absolute inset-x-0 top-full hidden max-h-[calc(100svh-var(--spacing-header))] overflow-y-auto border-t border-line bg-white shadow-float lg:block"
          >
            <ul className="container-site grid grid-cols-4 gap-x-10 gap-y-7 pt-7 pb-9 xl:grid-cols-5">
              {shop.categories.map((c) => (
                <li key={c.id} className="flex flex-col gap-2">
                  <Link
                    href={categoryHref(c.slug)}
                    onClick={() => setOpen(false)}
                    className="text-[0.9375rem] font-semibold hover:text-brand"
                  >
                    {c.name}
                  </Link>
                  {c.children.map((s) => (
                    <Link
                      key={s.id}
                      href={categoryHref(s.slug)}
                      onClick={() => setOpen(false)}
                      className="text-sm font-normal text-muted hover:text-brand"
                    >
                      {s.name}
                    </Link>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>
    </>
  )
}
