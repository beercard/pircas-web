'use client'

type Row = {
  shop?: {
    enabled?: boolean | null
    price?: number | null
    salePrice?: number | null
    variants?: { price?: number | null; salePrice?: number | null }[] | null
  } | null
}

const money = (n: number) => '$ ' + Math.round(n).toLocaleString('es-AR')

/** Precio en el listado de productos: el único, o "desde" si tiene medidas. */
export function PriceCell({ rowData }: { rowData?: Row }) {
  const shop = rowData?.shop
  if (!shop?.enabled) return <span className="pircas-price pircas-price--off">No se vende</span>
  const rows = (shop.variants ?? []).filter((v) => typeof v?.price === 'number')
  if (rows.length) {
    const min = Math.min(...rows.map((v) => v.salePrice || (v.price as number)))
    return (
      <span className="pircas-price">
        desde {money(min)} <small>{rows.length} medidas</small>
      </span>
    )
  }
  if (typeof shop.price !== 'number') return <span className="pircas-price">—</span>
  return (
    <span className="pircas-price">
      {shop.salePrice ? (
        <>
          <s>{money(shop.price)}</s> {money(shop.salePrice)}
        </>
      ) : (
        money(shop.price)
      )}
    </span>
  )
}

/** Importe en pesos en los listados. */
export function MoneyCell({ cellData }: { cellData?: number | null }) {
  return (
    <span className="pircas-price">{typeof cellData === 'number' ? money(cellData) : '—'}</span>
  )
}
