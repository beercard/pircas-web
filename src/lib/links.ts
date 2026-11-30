import { pathFor, ROUTES, type RoutableCollection } from './routes'
import { whatsappUrl, type WhatsAppConfig } from './whatsapp'

/** Forma del grupo `link` generado por `fields/link.ts`. */
export type CmsLink = {
  type?: 'reference' | 'custom' | 'whatsapp' | null
  newTab?: boolean | null
  label?: string | null
  reference?: {
    relationTo: string
    value: number | string | { slug?: string | null } | null
  } | null
  url?: string | null
  whatsappMessage?: string | null
  appearance?: 'primary' | 'secondary' | 'outline' | 'link' | null
}

export type ResolvedLink = {
  href: string
  label: string
  external: boolean
  newTab: boolean
  kind: 'internal' | 'external' | 'whatsapp'
  appearance: NonNullable<CmsLink['appearance']>
}

/**
 * El cotizador y el listado de productos pasaron a ser la tienda: los botones del CMS que
 * todavía apuntan ahí llevan a comprar, con un texto acorde.
 */
function toStore(href: string, label: string): { href: string; label: string } {
  const [path, query = ''] = href.split('?')
  if (path === ROUTES.quote)
    return {
      href: ROUTES.shop,
      label: /presupuest|cotiz/i.test(label) ? 'Comprar online' : label,
    }
  if (path === ROUTES.products) {
    const category = new URLSearchParams(query).get('categoria')
    if (category === 'lineas') return { href: ROUTES.lines, label }
    return { href: query ? `${ROUTES.shop}?${query}` : ROUTES.shop, label }
  }
  return { href, label }
}

/** Convierte un enlace del CMS en un href utilizable. Devuelve null si está incompleto. */
export function resolveLink(
  link: CmsLink | null | undefined,
  whatsapp?: WhatsAppConfig,
): ResolvedLink | null {
  if (!link) return null
  const label = link.label?.trim() ?? ''
  const appearance = link.appearance ?? 'primary'

  if (link.type === 'whatsapp') {
    const href = whatsapp ? whatsappUrl(whatsapp, link.whatsappMessage) : null
    if (!href) return null
    return { href, label, external: true, newTab: true, kind: 'whatsapp', appearance }
  }

  if (link.type === 'reference') {
    const value = link.reference?.value
    const slug = value && typeof value === 'object' ? value.slug : null
    if (!slug || !link.reference) return null
    return {
      ...toStore(pathFor(link.reference.relationTo as RoutableCollection, slug), label),
      external: false,
      newTab: Boolean(link.newTab),
      kind: 'internal',
      appearance,
    }
  }

  const url = link.url?.trim()
  if (!url) return null
  const external = /^(https?:)?\/\//i.test(url) || /^(mailto|tel):/i.test(url)
  return {
    ...(external ? { href: url, label } : toStore(url, label)),
    external,
    newTab: Boolean(link.newTab),
    kind: external ? 'external' : 'internal',
    appearance,
  }
}
