import type { Promotion } from '@/payload-types'

import type { QuantityPromo } from './pricing'

/** Promociones de la tienda (módulo puro). La vigencia se evalúa en cada visita. */

export const PROMOTION_TYPES = [
  { value: 'percent', label: '% de descuento' },
  { value: 'nxm', label: 'Llevá N, pagá M (2x1, 3x2, 3x1…)' },
  { value: 'second', label: 'Segunda unidad con descuento' },
] as const

export type ShopPromo = {
  id: number
  label: string
  scope: 'all' | 'products' | 'categories' | 'lines'
  ids: number[]
  startsAt: string | null
  endsAt: string | null
  priority: number
  /** % de descuento directo sobre el precio (0 = no es de este tipo). */
  percent: number
  quantity: QuantityPromo | null
}

const ids = (list: unknown): number[] =>
  (Array.isArray(list) ? list : []).map((v) =>
    v && typeof v === 'object' ? (v as { id: number }).id : (v as number),
  )

const between = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function toShopPromo(p: Promotion): ShopPromo | null {
  if (p.enabled === false) return null
  const base = {
    id: p.id,
    scope: p.scope,
    ids: ids(
      p.scope === 'products' ? p.products : p.scope === 'categories' ? p.categories : p.lines,
    ),
    startsAt: p.startsAt ?? null,
    endsAt: p.endsAt ?? null,
    priority: p.priority ?? 0,
  }
  const own = p.label?.trim()
  if (p.type === 'percent') {
    const percent = between(p.percent ?? 0, 0, 90)
    return percent ? { ...base, label: own || `${percent}% OFF`, percent, quantity: null } : null
  }
  if (p.type === 'nxm') {
    const take = Math.floor(p.take ?? 0)
    const pay = Math.floor(p.pay ?? 0)
    if (take < 2 || pay < 1 || pay >= take) return null
    const label = own || `${take}x${pay}`
    return {
      ...base,
      label,
      percent: 0,
      quantity: {
        id: p.id,
        label,
        take,
        discounted: take - pay,
        percent: 100,
        mix: Boolean(p.mix),
      },
    }
  }
  const percent = between(p.percent ?? 0, 0, 100)
  if (!percent) return null
  const label = own || `2.ª unidad ${percent}% OFF`
  return {
    ...base,
    label,
    percent: 0,
    quantity: { id: p.id, label, take: 2, discounted: 1, percent, mix: Boolean(p.mix) },
  }
}

export const isActive = (p: Pick<ShopPromo, 'startsAt' | 'endsAt'>, now = Date.now()) =>
  (!p.startsAt || Date.parse(p.startsAt) <= now) && (!p.endsAt || Date.parse(p.endsAt) >= now)

type Target = {
  id: number
  categoryId: number | null
  parentCategoryId: number | null
  lineId: number | null
}

const applies = (p: ShopPromo, t: Target) =>
  p.scope === 'all' ||
  (p.scope === 'products' && p.ids.includes(t.id)) ||
  (p.scope === 'categories' &&
    [t.categoryId, t.parentCategoryId].some((id) => id !== null && p.ids.includes(id))) ||
  (p.scope === 'lines' && t.lineId !== null && p.ids.includes(t.lineId))

/** La promo que le toca a un producto (no se acumulan): la de mayor prioridad, o la más reciente. */
export function promoFor(promos: ShopPromo[], target: Target, now = Date.now()): ShopPromo | null {
  return (
    promos
      .filter((p) => isActive(p, now) && applies(p, target))
      .sort((a, b) => b.priority - a.priority || b.id - a.id)[0] ?? null
  )
}
