'use client'

import { toast } from '@payloadcms/ui'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import { formatPrice, withVat } from '@/lib/shop/pricing'

export type PriceProduct = {
  id: number
  name: string
  category: string
  /** Tiene cambios guardados sin publicar: no se edita acá (se publicarían). */
  pending: boolean
  price: number | null
  salePrice: number | null
  variants: { id: string; label: string; price: number; salePrice: number | null }[]
}

type Cell = { price: string; sale: string }
type Row = {
  key: string
  productId: number
  variantId: string | null
  label: string
  initial: Cell
}

const text = (n: number | null) => (n === null ? '' : String(n))
const num = (s: string) => {
  const n = Number(s.replace(/[^\d]/g, ''))
  return Number.isFinite(n) ? n : 0
}
const roundTo = (n: number, step: number) => Math.max(1, Math.round(n / step) * step)

function rowsOf(p: PriceProduct): Row[] {
  if (p.variants.length)
    return p.variants.map((v) => ({
      key: `${p.id}:${v.id}`,
      productId: p.id,
      variantId: v.id,
      label: v.label,
      initial: { price: text(v.price), sale: text(v.salePrice) },
    }))
  return [
    {
      key: String(p.id),
      productId: p.id,
      variantId: null,
      label: 'Precio único',
      initial: { price: text(p.price), sale: text(p.salePrice) },
    },
  ]
}

export function PricesTable({
  products,
  vat,
  adminRoute,
}: {
  products: PriceProduct[]
  vat: number
  adminRoute: string
}) {
  const router = useRouter()
  const [edits, setEdits] = useState<Record<string, Cell>>({})
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [action, setAction] = useState<'up' | 'down' | 'sale' | 'clear'>('up')
  const [percent, setPercent] = useState('10')
  const [step, setStep] = useState(100)
  const [saving, setSaving] = useState(false)

  const all = useMemo(() => products.map((p) => ({ product: p, rows: rowsOf(p) })), [products])
  const categories = useMemo(() => [...new Set(products.map((p) => p.category))].sort(), [products])
  const visible = all.filter(
    ({ product }) =>
      (!category || product.category === category) &&
      (!search || product.name.toLowerCase().includes(search.trim().toLowerCase())),
  )
  const cellOf = (r: Row) => edits[r.key] ?? r.initial
  const isDirty = (r: Row) => {
    const c = edits[r.key]
    return Boolean(c && (c.price !== r.initial.price || c.sale !== r.initial.sale))
  }
  const invalid = (r: Row) => {
    const c = cellOf(r)
    return num(c.price) < 1 || (c.sale !== '' && num(c.sale) >= num(c.price))
  }
  const dirtyRows = all.flatMap(({ rows }) => rows).filter(isDirty)
  const locked = new Set(products.filter((p) => p.pending).map((p) => p.id))
  const bad = dirtyRows.filter(invalid)

  const edit = (r: Row, patch: Partial<Cell>) =>
    setEdits((e) => ({ ...e, [r.key]: { ...cellOf(r), ...patch } }))

  function applyPercent() {
    const p = Number(percent.replace(',', '.'))
    if (action !== 'clear' && !(p > 0 && p <= (action === 'up' ? 500 : 90))) {
      toast.error('Ingresá un porcentaje válido.')
      return
    }
    setEdits((prev) => {
      const next = { ...prev }
      for (const { product, rows } of visible)
        for (const r of rows) {
          if (product.pending) continue
          const c = next[r.key] ?? r.initial
          const base = num(c.price)
          if (!base) continue
          if (action === 'clear') next[r.key] = { ...c, sale: '' }
          else if (action === 'sale')
            next[r.key] = { ...c, sale: String(roundTo(base * (1 - p / 100), step)) }
          else {
            const k = action === 'up' ? 1 + p / 100 : 1 - p / 100
            next[r.key] = {
              price: String(roundTo(base * k, step)),
              sale: c.sale ? String(roundTo(num(c.sale) * k, step)) : '',
            }
          }
        }
      return next
    })
  }

  async function save() {
    if (saving || !dirtyRows.length) return
    if (bad.length) {
      toast.error('Hay precios vacíos o promocionales que no son menores que el precio.')
      return
    }
    setSaving(true)
    const changes = all.flatMap(({ product, rows }) => {
      const dirty = rows.filter(isDirty)
      if (!dirty.length) return []
      const value = (r: Row) => ({
        price: num(cellOf(r).price),
        salePrice: cellOf(r).sale ? num(cellOf(r).sale) : null,
      })
      return [
        product.variants.length
          ? {
              id: product.id,
              variants: dirty.map((r) => ({ id: r.variantId as string, ...value(r) })),
            }
          : { id: product.id, ...value(dirty[0]) },
      ]
    })
    try {
      let saved = 0
      const skipped: { name: string; reason: string }[] = []
      const savedIds = new Set<number>()
      // De a tandas: muchos productos en un solo pedido podrían superar el tiempo del servidor.
      for (let i = 0; i < changes.length; i += 10) {
        const res = await fetch('/api/products/bulk-prices', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ changes: changes.slice(i, i + 10) }),
        })
        const body = await res.json().catch(() => null)
        if (!res.ok) throw new Error(body?.errors?.[0]?.message || 'No se pudo guardar.')
        saved += body.saved.length
        body.saved.forEach((id: number) => savedIds.add(id))
        skipped.push(...body.skipped)
      }
      if (saved)
        toast.success(`${saved} ${saved === 1 ? 'producto actualizado' : 'productos actualizados'}`)
      for (const s of skipped) toast.error(`${s.name}: ${s.reason}.`)
      setEdits((e) =>
        Object.fromEntries(
          Object.entries(e).filter(([key]) => !savedIds.has(Number(key.split(':')[0]))),
        ),
      )
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo guardar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="pp__tools">
        <label>
          Buscar
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre del producto"
          />
        </label>
        <label>
          Categoría
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <fieldset className="pp__bulk">
          <legend>Ajustar los {visible.length} productos que ves</legend>
          <select
            aria-label="Acción"
            value={action}
            onChange={(e) => setAction(e.target.value as typeof action)}
          >
            <option value="up">Aumentar precios</option>
            <option value="down">Bajar precios</option>
            <option value="sale">Poner precio promocional</option>
            <option value="clear">Quitar precio promocional</option>
          </select>
          {action !== 'clear' && (
            <>
              <span className="pp__pct">
                <input
                  aria-label="Porcentaje"
                  inputMode="decimal"
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                />
                %
              </span>
              <select
                aria-label="Redondeo"
                value={step}
                onChange={(e) => setStep(Number(e.target.value))}
              >
                <option value={1}>Sin redondear</option>
                <option value={10}>Redondear a $10</option>
                <option value={100}>Redondear a $100</option>
                <option value={1000}>Redondear a $1.000</option>
              </select>
            </>
          )}
          <button type="button" className="pd-btn" onClick={applyPercent}>
            Aplicar
          </button>
        </fieldset>
      </div>

      {visible.length === 0 ? (
        <p className="pp__empty">No hay productos con ese filtro.</p>
      ) : (
        visible.map(({ product, rows }) => (
          <section key={product.id} className="pp__product">
            <header>
              <Link href={`${adminRoute}/collections/products/${product.id}`} prefetch={false}>
                {product.name}
              </Link>
              <span>
                {product.pending && (
                  <a
                    className="pircas-pub pircas-pub--changed"
                    href={`${adminRoute}/collections/products/${product.id}`}
                  >
                    Cambios sin publicar
                  </a>
                )}{' '}
                {product.category}
              </span>
            </header>
            <div className="pp__row pp__row--head" aria-hidden="true">
              <span>Medida</span>
              <span>Precio sin IVA</span>
              <span>Promocional</span>
              <span>En la tienda</span>
            </div>
            {rows.map((r) => {
              const c = cellOf(r)
              const shown = num(c.sale) > 0 && num(c.sale) < num(c.price) ? num(c.sale) : 0
              return (
                <div
                  key={r.key}
                  className="pp__row"
                  data-dirty={isDirty(r) || undefined}
                  data-invalid={(isDirty(r) && invalid(r)) || undefined}
                >
                  <span className="pp__label">{r.label}</span>
                  <input
                    aria-label={`Precio de ${product.name} ${r.label}`}
                    inputMode="numeric"
                    disabled={locked.has(product.id)}
                    value={c.price}
                    onChange={(e) => edit(r, { price: e.target.value.replace(/[^\d]/g, '') })}
                  />
                  <input
                    aria-label={`Precio promocional de ${product.name} ${r.label}`}
                    inputMode="numeric"
                    placeholder="—"
                    disabled={locked.has(product.id)}
                    value={c.sale}
                    onChange={(e) => edit(r, { sale: e.target.value.replace(/[^\d]/g, '') })}
                  />
                  <span className="pp__final">
                    {shown > 0 && <s>{formatPrice(withVat(num(c.price), vat))}</s>}
                    <strong>{formatPrice(withVat(shown || num(c.price), vat))}</strong>
                  </span>
                </div>
              )
            })}
          </section>
        ))
      )}

      {dirtyRows.length > 0 && (
        <div className="pp__save" role="status">
          <span>
            {dirtyRows.length} {dirtyRows.length === 1 ? 'precio cambiado' : 'precios cambiados'}
            {bad.length > 0 && ` · ${bad.length} para revisar`}
          </span>
          <button type="button" className="pd-btn" onClick={() => setEdits({})} disabled={saving}>
            Descartar
          </button>
          <button
            type="button"
            className="pd-btn pd-btn--primary"
            onClick={save}
            disabled={saving || bad.length > 0}
          >
            {saving ? 'Guardando…' : 'Guardar precios'}
          </button>
        </div>
      )}
    </>
  )
}
