import type { ShopProduct } from './config'
import { priceBreakdown, type PriceBreakdown } from './pricing'
import type { VariantRow } from './variants'

export type { ShopProduct } from './config'

/** Precio final de una selección (misma cuenta en el navegador y en el servidor). */
export function selectionPrice(
  product: Pick<ShopProduct, 'net' | 'compareNet' | 'rules' | 'vat' | 'accessories'>,
  variant: Pick<VariantRow, 'price' | 'compare'> | null,
  accessories: readonly string[],
): PriceBreakdown {
  const extra = product.accessories
    .filter((a) => accessories.includes(a.value))
    .reduce((sum, a) => sum + a.net, 0)
  const net = variant?.price ?? product.net
  const compare = variant ? (variant.compare ?? null) : product.compareNet
  return priceBreakdown(
    net + extra,
    product.rules,
    product.vat,
    compare === null ? null : compare + extra,
  )
}
