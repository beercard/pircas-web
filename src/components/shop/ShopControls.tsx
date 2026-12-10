'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { SlidersHorizontal, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { trackEcommerce, type EcommerceItem } from '@/lib/analytics/track'

/** Ordenar: cambia al elegir, sin botón. */
export function SortSelect({
  options,
  value,
}: {
  options: readonly { value: string; label: string }[]
  value: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-normal text-muted sm:flex-none">
      <span className="hidden whitespace-nowrap sm:inline">Ordenar por</span>
      <select
        aria-label="Ordenar por"
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params)
          next.delete('pagina') // otro orden: desde la primera página
          if (e.target.value === options[0].value) next.delete('orden')
          else next.set('orden', e.target.value)
          const qs = next.toString()
          router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
        }}
        className="h-11 w-full min-w-0 border border-line-strong bg-white px-3 text-sm font-medium text-ink outline-none focus:border-brand"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Filtros del celular en un panel a pantalla completa. */
export function FilterDrawer({
  active,
  total,
  children,
}: {
  /** Cantidad de filtros aplicados. */
  active: number
  total: number
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  // Al aplicar un filtro cambia la URL: se cierra el panel.
  const params = useSearchParams().toString()
  const [last, setLast] = useState(params)
  if (params !== last) {
    setLast(params)
    setOpen(false)
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="flex h-11 flex-1 items-center justify-center gap-2 border border-line-strong bg-white px-4 text-sm font-medium lg:hidden">
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        Filtrar{active > 0 && ` (${active})`}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-ink-deep/55 data-[state=open]:animate-[fade-in_.2s_ease]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-[81] flex w-[min(100vw,24rem)] flex-col bg-white text-ink data-[state=open]:animate-[drawer-in_.28s_var(--ease-soft)]"
        >
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
            <Dialog.Title className="text-lg">Filtros</Dialog.Title>
            <Dialog.Close
              className="-mr-2 flex size-11 items-center justify-center"
              aria-label="Cerrar filtros"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </header>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
          <Dialog.Close className="h-14 shrink-0 bg-brand text-sm font-semibold text-white">
            Ver {total} {total === 1 ? 'producto' : 'productos'}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Evento de listado visto (GA4: view_item_list). */
export function TrackList({ name, items }: { name: string; items: EcommerceItem[] }) {
  const sent = useRef('')
  useEffect(() => {
    const key = name + items.map((i) => i.item_id).join(',')
    if (sent.current === key) return
    sent.current = key
    trackEcommerce('view_item_list', items, { item_list_name: name })
  }, [name, items])
  return null
}
