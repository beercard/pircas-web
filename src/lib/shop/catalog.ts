import type { ShopProduct } from './config'

export type CategoryNode = {
  id: number
  name: string
  slug: string
  children: { id: number; name: string; slug: string }[]
}

/**
 * Árbol de categorías de la tienda (categoría → subcategorías), solo con las que tienen
 * productos a la venta. Respeta el orden del panel.
 */
export function storeCategoryTree(
  categories: { id: number; name: string; slug?: string | null; parent?: unknown }[],
  products: ShopProduct[],
): CategoryNode[] {
  const parentOf = (c: { parent?: unknown }) =>
    typeof c.parent === 'number'
      ? c.parent
      : c.parent && typeof c.parent === 'object' && 'id' in c.parent
        ? (c.parent as { id: number }).id
        : null
  const used = new Set(products.map((p) => p.categoryId).filter((id): id is number => id !== null))
  return categories
    .filter((c) => c.slug && parentOf(c) === null)
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug!,
      children: categories
        .filter((s) => s.slug && parentOf(s) === c.id && used.has(s.id))
        .map((s) => ({ id: s.id, name: s.name, slug: s.slug! })),
    }))
    .filter((c) => used.has(c.id) || c.children.length > 0)
}

/** Ids de una categoría y sus subcategorías. */
export const categoryIds = (node: CategoryNode | { id: number }) => [
  node.id,
  ...('children' in node ? node.children.map((c) => c.id) : []),
]
