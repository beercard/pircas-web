'use client'

import { useSyncExternalStore } from 'react'

import { trackEcommerce, type EcommerceItem } from '@/lib/analytics/track'
import type { ShopProduct } from '@/lib/shop/config'
import type { AccessoryValue } from '@/lib/shop/options'
import type { PriceBreakdown } from '@/lib/shop/pricing'
import { MAX_QTY } from '@/lib/shop/schema'

/**
 * Carrito del navegador (localStorage). Guarda una copia del producto para mostrarlo al
 * instante; los precios se vuelven a leer del servidor en el carrito y al confirmar.
 */

export type CartLine = {
  key: string
  product: ShopProduct
  color: string | null
  accessories: AccessoryValue[]
  measure: string | null
  option: string | null
  choices: string[]
  quantity: number
  unit: PriceBreakdown
  issue?: string | null
}

/** Lo que distingue una línea de otra del mismo producto. */
export type Selection = Pick<
  CartLine,
  'color' | 'accessories' | 'measure' | 'option' | 'choices' | 'unit'
>

type State = { lines: CartLine[]; open: boolean; lastAdded: string | null }

const STORAGE_KEY = 'pircas-carrito-v2'
const EMPTY: State = { lines: [], open: false, lastAdded: null }

let state: State = EMPTY
let loaded = false
const listeners = new Set<() => void>()

const keyOf = (productId: number, s: Omit<Selection, 'unit'>) =>
  [
    productId,
    s.color ?? '',
    [...s.accessories].sort().join('+'),
    s.measure ?? '',
    s.option ?? '',
    s.choices.join('+'),
  ].join(':')

const validLine = (l: CartLine | null | undefined): l is CartLine =>
  Boolean(
    l?.product?.id &&
    l.quantity > 0 &&
    typeof l.unit?.list === 'number' &&
    Array.isArray(l.accessories) &&
    Array.isArray(l.choices),
  )

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const lines = raw ? (JSON.parse(raw) as CartLine[]) : []
    if (Array.isArray(lines)) state = { ...state, lines: lines.filter(validLine) }
  } catch {
    // Almacenamiento bloqueado o dato inválido: se empieza con el carrito vacío.
  }
}

function set(next: State, persist = true) {
  state = next
  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next.lines))
    } catch {
      // Sin almacenamiento el carrito vive solo en esta pestaña.
    }
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  load()
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return
    loaded = false
    state = { ...state, lines: [] }
    load()
    listeners.forEach((l) => l())
  }
  window.addEventListener('storage', onStorage)
  queueMicrotask(listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

const clamp = (qty: number) => Math.max(1, Math.min(qty, MAX_QTY))

export const toEcommerceItem = (
  l: Pick<CartLine, 'product' | 'unit' | 'quantity'> & { measure?: string | null },
): EcommerceItem => ({
  item_id: String(l.product.id),
  item_name: l.product.name,
  item_category: l.product.category ?? undefined,
  item_variant: l.measure ?? l.product.measure ?? undefined,
  price: l.unit.list,
  quantity: l.quantity,
})

export const cart = {
  add(
    product: ShopProduct,
    selection: Selection,
    quantity = 1,
    { open = true }: { open?: boolean } = {},
  ) {
    load()
    const key = keyOf(product.id, selection)
    // Se guarda una copia liviana del producto (sin la tabla de medidas).
    const { variants: _variants, ...light } = product
    const existing = state.lines.find((l) => l.key === key)
    const line: CartLine = {
      key,
      product: light,
      ...selection,
      quantity: clamp((existing?.quantity ?? 0) + quantity),
    }
    const lines = existing
      ? state.lines.map((l) => (l.key === key ? line : l))
      : [...state.lines, line]
    set({ lines, open, lastAdded: key })
    trackEcommerce('add_to_cart', [toEcommerceItem({ ...line, quantity })])
  },
  setQuantity(key: string, quantity: number) {
    set({
      ...state,
      lines: state.lines.map((l) => (l.key === key ? { ...l, quantity: clamp(quantity) } : l)),
    })
  },
  remove(key: string) {
    const line = state.lines.find((l) => l.key === key)
    set({ ...state, lines: state.lines.filter((l) => l.key !== key) })
    if (line) trackEcommerce('remove_from_cart', [toEcommerceItem(line)])
  },
  clear() {
    load()
    set({ lines: [], open: false, lastAdded: null })
  },
  open: () => set({ ...state, open: true }, false),
  close: () => {
    if (state.open || state.lastAdded) set({ ...state, open: false, lastAdded: null }, false)
  },
  /** Actualiza precios y disponibilidad con los datos del servidor y quita lo que ya no existe. */
  sync(fresh: (Omit<CartLine, 'key'> & { key?: string })[], sentKeys: string[]) {
    const updated = new Map<string, CartLine>()
    for (const f of fresh) {
      const key = keyOf(f.product.id, f)
      updated.set(key, { ...f, key })
    }
    const lines = state.lines.flatMap((l) => {
      const f = updated.get(l.key)
      if (f) return [{ ...l, product: f.product, unit: f.unit, issue: f.issue ?? null }]
      // Agregado mientras se consultaba: se conserva.
      if (!sentKeys.includes(l.key)) return [l]
      // La combinación cambió en el servidor (ej. otra opción): se muestra para revisar.
      return fresh.some((x) => x.product.id === l.product.id)
        ? [{ ...l, issue: 'Esta opción cambió. Volvé a elegirla en el producto.' }]
        : []
    })
    set({ ...state, lines })
  },
}

export function useCart(): State & { count: number; ready: boolean } {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  )
  return {
    ...snapshot,
    count: snapshot.lines.reduce((n, l) => n + l.quantity, 0),
    ready: loaded,
  }
}

export const toCartItems = (lines: CartLine[]) =>
  lines.map((l) => ({
    productId: l.product.id,
    color: l.color,
    accessories: l.accessories,
    measure: l.measure,
    option: l.option,
    choices: l.choices,
    quantity: l.quantity,
  }))

export const cartPricedLines = (lines: CartLine[]) =>
  lines.map((l) => ({
    productId: l.product.id,
    unit: l.unit,
    quantity: l.quantity,
    promo: l.product.promo,
  }))
