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
import { SectionSwitch } from './SectionSwitch'
import { StoreHeader } from './StoreHeader'

/** Header del sitio: el institucional o el de la tienda, según la página. Datos del CMS. */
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
    href: ROUTES.quote,
    label: 'Solicitar presupuesto',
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

  const nav = resolveNavigation(header, whatsapp)
  const common = {
    cta,
    brandName: settings.brandName,
    logo,
    announcement: shop.enabled ? shop.announcement : null,
  }
  const site = <HeaderClient {...common} nav={withShop(nav, shop.enabled)} shop={shop.enabled} />
  if (!shop.enabled) return site
  return (
    <SectionSwitch
      site={site}
      store={
        <StoreHeader
          {...common}
          nav={shopNav(nav)}
          shop={{ categories: tree, shipping: shop.shipping }}
        />
      }
    />
  )
}

/** Menú institucional: la tienda va al lado de Productos. */
function withShop(nav: NavItem[], open: boolean): NavItem[] {
  if (!open || nav.some((i) => i.href === ROUTES.shop)) return nav
  const item: NavItem = {
    href: ROUTES.shop,
    label: 'Tienda',
    external: false,
    newTab: false,
    mega: null,
  }
  const at = nav.findIndex((i) => i.href === ROUTES.products)
  return at >= 0 ? [...nav.slice(0, at + 1), item, ...nav.slice(at + 1)] : [item, ...nav]
}

/** Menú de la tienda: "Productos" es la tienda (un solo catálogo). */
function shopNav(nav: NavItem[]): NavItem[] {
  const rest = nav.filter(
    (i) => i.href !== ROUTES.products && i.href !== ROUTES.shop && i.href !== ROUTES.quote,
  )
  return [
    { href: ROUTES.shop, label: 'Tienda', external: false, newTab: false, mega: null },
    ...rest,
  ]
}
