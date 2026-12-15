'use client'

import { Search } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder'
import { cn } from '@/lib/cn'
import { pathFor, ROUTES } from '@/lib/routes'
import { formatPrice } from '@/lib/shop/pricing'

type Result = { slug: string; name: string; image: string | null; price: number; from: boolean }

/** Buscador del encabezado con sugerencias (foto y precio) mientras se escribe. */
export function SearchBox({ className }: { className?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const id = useId()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [total, setTotal] = useState(0)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const boxRef = useRef<HTMLDivElement>(null)

  // Al navegar se cierran las sugerencias.
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      fetch(`/api/shop/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return
          setResults(data.results)
          setTotal(data.total ?? 0)
          setActive(-1)
        })
        .catch(() => {})
    }, 180)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q])

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  const term = q.trim()
  const show = open && term.length >= 2
  const allHref = `${ROUTES.shop}?q=${encodeURIComponent(term)}`

  return (
    <div ref={boxRef} className={cn('relative', className)}>
      <form
        action={ROUTES.shop}
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (!term) return
          setOpen(false)
          router.push(active >= 0 ? pathFor('products', results[active].slug) : allHref)
        }}
        className="flex h-11 items-center border border-line-strong bg-white focus-within:border-brand"
      >
        <label htmlFor={`${id}-q`} className="sr-only">
          Buscar productos
        </label>
        <input
          id={`${id}-q`}
          name="q"
          type="search"
          value={q}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Buscar ventanas, puertas, mamparas…"
          role="combobox"
          aria-expanded={show}
          aria-controls={`${id}-list`}
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false)
            if (!show || !results.length) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(results.length - 1, a + 1))
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(-1, a - 1))
            }
          }}
          // 16 px: el celular no hace zoom al tocar el campo.
          className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-base font-normal text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="flex h-full w-12 shrink-0 items-center justify-center text-ink hover:text-brand"
        >
          <Search aria-hidden="true" className="size-5" />
        </button>
      </form>

      <div
        id={`${id}-list`}
        role="listbox"
        aria-label="Sugerencias"
        hidden={!show}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-[min(70svh,32rem)] overflow-y-auto border border-line bg-white text-ink shadow-float"
      >
        {show &&
          results.map((r, i) => (
            <Link
              key={r.slug}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              href={pathFor('products', r.slug)}
              onClick={() => setOpen(false)}
              className={cn(
                'flex items-center gap-3.5 px-3.5 py-2.5 hover:bg-stone',
                i === active && 'bg-stone',
              )}
            >
              <span className="relative size-12 shrink-0 overflow-hidden bg-stone">
                {r.image ? (
                  <Image
                    src={r.image}
                    alt=""
                    fill
                    sizes="48px"
                    className="object-contain object-center"
                  />
                ) : (
                  <ImagePlaceholder />
                )}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="line-clamp-2 text-sm font-medium">{r.name}</span>
                <span className="text-sm font-normal text-muted">
                  {r.from && 'desde '}
                  <span className="font-semibold text-ink">{formatPrice(r.price)}</span>
                </span>
              </span>
            </Link>
          ))}
        {show && results.length > 0 && (
          <Link
            href={allHref}
            onClick={() => setOpen(false)}
            className="block border-t border-line px-3.5 py-3 text-center text-sm font-semibold text-brand hover:bg-stone"
          >
            Ver {total === 1 ? 'el resultado' : `los ${total} resultados`}
          </Link>
        )}
        {show && results.length === 0 && (
          <p className="px-3.5 py-4 text-sm font-normal text-muted">
            Sin resultados para “{term}”.
          </p>
        )}
      </div>
    </div>
  )
}
