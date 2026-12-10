import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { cn } from '@/lib/cn'

/** Números a mostrar: primera, última y las vecinas de la actual (con "…" en los saltos). */
export function pageItems(current: number, total: number): (number | '…')[] {
  const pages = new Set([1, total, current - 1, current, current + 1])
  if (current <= 3) [2, 3, 4].forEach((n) => pages.add(n))
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => pages.add(n))
  const list = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  list.forEach((n, i) => {
    // Si falta un solo número se muestra ese número; con más, "…".
    if (i > 0 && n - list[i - 1] === 2) out.push(n - 1)
    else if (i > 0 && n - list[i - 1] > 2) out.push('…')
    out.push(n)
  })
  return out
}

/** Paginación numerada de la tienda (enlaces reales: funcionan sin JavaScript y para Google). */
export function Pagination({
  page,
  totalPages,
  href,
}: {
  page: number
  totalPages: number
  href: (page: number) => string
}) {
  if (totalPages <= 1) return null
  const box =
    'flex size-10 items-center justify-center border text-sm tabular-nums transition-colors sm:size-11'
  return (
    <nav aria-label="Páginas de productos" className="mt-2 flex justify-center">
      <ul className="flex flex-wrap items-center justify-center gap-1.5">
        <li>
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              rel="prev"
              aria-label="Página anterior"
              className={cn(box, 'border-line-strong bg-white hover:border-ink')}
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <span aria-hidden="true" className={cn(box, 'border-line text-muted/50')}>
              <ChevronLeft className="size-4" />
            </span>
          )}
        </li>
        {pageItems(page, totalPages).map((n, i) =>
          n === '…' ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                href={href(n)}
                aria-label={`Página ${n}`}
                aria-current={n === page ? 'page' : undefined}
                className={cn(
                  box,
                  n === page
                    ? 'border-ink bg-ink font-semibold text-white'
                    : 'border-line-strong bg-white font-normal hover:border-ink',
                )}
              >
                {n}
              </Link>
            </li>
          ),
        )}
        <li>
          {page < totalPages ? (
            <Link
              href={href(page + 1)}
              rel="next"
              aria-label="Página siguiente"
              className={cn(box, 'border-line-strong bg-white hover:border-ink')}
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <span aria-hidden="true" className={cn(box, 'border-line text-muted/50')}>
              <ChevronRight className="size-4" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  )
}
