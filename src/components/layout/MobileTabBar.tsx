'use client'

import { House, LayoutGrid, PackageSearch, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { TrackedAnchor } from '@/components/analytics/TrackedAnchor'
import { cart } from '@/components/shop/cart-store'
import { CartCount } from '@/components/shop/CartButton'
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/lib/routes'

import { isActivePath } from './nav-types'

/** Barra inferior del celular, como en las apps de compra. */
export function MobileTabBar({ whatsappHref }: { whatsappHref: string | null }) {
  const pathname = usePathname()
  const item = (active: boolean) =>
    cn(
      'relative flex h-[60px] w-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium',
      active ? 'text-brand' : 'text-ink',
    )
  const links = [
    { href: ROUTES.home, label: 'Inicio', icon: House },
    { href: ROUTES.shop, label: 'Tienda', icon: LayoutGrid },
  ]
  return (
    <nav
      data-mobile-cta-bar
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {links.map(({ href, label, icon: Icon }) => {
        const active = isActivePath(pathname, href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={item(active)}
          >
            <Icon aria-hidden="true" className="size-[22px]" strokeWidth={1.7} />
            {label}
          </Link>
        )
      })}
      <button type="button" onClick={() => cart.open()} className={item(false)}>
        <span className="relative">
          <ShoppingCart aria-hidden="true" className="size-[22px]" strokeWidth={1.7} />
          <CartCount className="-top-2 -right-2.5" />
        </span>
        Carrito
      </button>
      <Link
        href={ROUTES.tracking}
        aria-current={isActivePath(pathname, ROUTES.tracking) ? 'page' : undefined}
        className={item(isActivePath(pathname, ROUTES.tracking))}
      >
        <PackageSearch aria-hidden="true" className="size-[22px]" strokeWidth={1.7} />
        Mi pedido
      </Link>
      {whatsappHref ? (
        <TrackedAnchor
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          event="whatsapp_click"
          params={{ location: 'mobile_bar' }}
          className={item(false)}
        >
          <WhatsAppIcon className="size-[22px] text-whatsapp" />
          WhatsApp
        </TrackedAnchor>
      ) : (
        <Link href={ROUTES.contact} className={item(isActivePath(pathname, ROUTES.contact))}>
          Contacto
        </Link>
      )}
    </nav>
  )
}
