import { getProductCategories, getProducts } from '@/lib/data/catalog'
import { getHeader, getSiteSettings } from '@/lib/data/globals'
import type { CmsLink } from '@/lib/links'
import { mediaSrc } from '@/lib/media'
import { ROUTES } from '@/lib/routes'
import { storeCategoryTree } from '@/lib/shop/catalog'
import { getShopConfig, toShopProduct } from '@/lib/shop/config'
import { getWhatsAppConfig } from '@/lib/whatsapp'

import { HeaderClient } from './HeaderClient'
import { resolveNavigation, toSimple, type NavItem } from './nav-types'

/** Header del sitio: menú y datos del CMS; categorías y carrito de la tienda. */
export async function SiteHeader() {
  const [header, settings, shop, categories, products] = await Promise.all([
    getHeader(),
    getSiteSettings(),
    getShopConfig(),
    getProductCategories(),
    getProducts({ shop: true, limit: 300 }),
  ])
  const whatsapp = getWhatsAppConfig(settings)
  const cta = toSimple(header.cta as CmsLink, whatsapp) ?? {
    href: ROUTES.contact,
    label: 'Contacto',
    external: false,
    newTab: false,
  }
  const logo =
    settings.logo && typeof settings.logo === 'object' && settings.logo.url
      ? {
          url: mediaSrc(settings.logo.url) ?? settings.logo.url,
          width: settings.logo.width ?? 200,
          height: settings.logo.height ?? 60,
        }
      : null
  const tree = shop.enabled
    ? storeCategoryTree(
        categories,
        products.flatMap((p) => toShopProduct(p, shop) ?? []),
      )
    : []

  return (
    <HeaderClient
      nav={shopNav(resolveNavigation(header, whatsapp), shop.enabled)}
      cta={cta}
      brandName={settings.brandName}
      logo={logo}
      shop={shop.enabled ? { categories: tree, shipping: shop.shipping } : null}
      announcement={shop.enabled ? shop.announcement : null}
    />
  )
}

/** Con la tienda abierta, "Productos" es la tienda (un solo catálogo). */
function shopNav(nav: NavItem[], open: boolean): NavItem[] {
  if (!open) return nav
  const rest = nav.filter(
    (i) => i.href !== ROUTES.products && i.href !== ROUTES.shop && i.href !== ROUTES.quote,
  )
  return [
    { href: ROUTES.shop, label: 'Tienda', external: false, newTab: false, mega: null },
    ...rest,
  ]
}
