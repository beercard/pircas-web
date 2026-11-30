'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { ChevronDown, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { BrandLogo } from '@/components/ui/Brand'
import { buttonVariants } from '@/components/ui/button-variants'
import { cn } from '@/lib/cn'
import { ROUTES } from '@/lib/routes'
import type { CategoryNode } from '@/lib/shop/catalog'

import { isActivePath, type NavItem, type SimpleLink } from './nav-types'

type Props = {
  nav: NavItem[]
  cta: SimpleLink
  brandName: string
  pathname: string
  categories: CategoryNode[]
}

const categoryHref = (slug: string) => `${ROUTES.shop}?categoria=${encodeURIComponent(slug)}`

/** Menú de la tienda en celular y tablet: categorías de la tienda y páginas. Accesible: foco atrapado, Escape. */
export function StoreMenu({ nav, cta, brandName, pathname, categories }: Props) {
  const [open, setOpen] = useState(false)
  // Cierra el menú al navegar (ajuste de estado durante el render, patrón recomendado por React).
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setOpen(false)
  }
  const close = () => setOpen(false)
  const row = 'flex min-h-12 flex-1 items-center text-[0.9375rem] font-medium hover:text-brand'

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="-ml-2.5 flex size-11 items-center justify-center lg:hidden"
        aria-label="Abrir menú"
      >
        <Menu aria-hidden="true" className="size-6" strokeWidth={1.7} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-ink-deep/55 data-[state=closed]:animate-[fade-out_.2s_ease] data-[state=open]:animate-[fade-in_.2s_ease]" />
        <Dialog.Content
          className="fixed inset-y-0 left-0 z-[81] flex w-[min(88vw,24rem)] flex-col overflow-y-auto overscroll-contain bg-white text-ink outline-none data-[state=open]:animate-[fade-in_200ms_ease-out]"
          aria-describedby={undefined}
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
            <BrandLogo brandName={brandName.split(' ')[0]?.toUpperCase()} />
            <Dialog.Title className="sr-only">Menú</Dialog.Title>
            <Dialog.Close
              className="-mr-2 flex size-11 items-center justify-center"
              aria-label="Cerrar menú"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </div>

          {categories.length > 0 && (
            <nav aria-label="Categorías" className="px-5 pt-5">
              <p className="pb-1 text-sm font-normal text-muted">Categorías</p>
              <ul className="divide-y divide-line">
                <li className="flex">
                  <Link href={ROUTES.shop} onClick={close} className={row}>
                    Todos los productos
                  </Link>
                </li>
                {categories.map((c) => (
                  <li key={c.id}>
                    {c.children.length ? (
                      <details className="group">
                        <summary
                          className={cn(
                            row,
                            'cursor-pointer list-none justify-between [&::-webkit-details-marker]:hidden',
                          )}
                        >
                          {c.name}
                          <ChevronDown
                            aria-hidden="true"
                            className="size-4 text-muted transition-transform group-open:rotate-180"
                          />
                        </summary>
                        <ul className="pb-2 pl-3.5">
                          {[{ id: 0, name: `Todo en ${c.name}`, slug: c.slug }, ...c.children].map(
                            (s) => (
                              <li key={s.id}>
                                <Link
                                  href={categoryHref(s.slug)}
                                  onClick={close}
                                  className="flex min-h-11 items-center text-sm font-normal text-muted hover:text-brand"
                                >
                                  {s.name}
                                </Link>
                              </li>
                            ),
                          )}
                        </ul>
                      </details>
                    ) : (
                      <Link href={categoryHref(c.slug)} onClick={close} className={cn(row, 'flex')}>
                        {c.name}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <nav aria-label="Principal (mobile)" className="px-5 pt-6 pb-6">
            <p className="pb-1 text-sm font-normal text-muted">PIRCAS</p>
            <ul className="divide-y divide-line">
              {nav.map((item) => (
                <li key={`${item.href}-${item.label}`} className="flex">
                  <Link
                    href={item.href}
                    onClick={close}
                    aria-current={isActivePath(pathname, item.href) ? 'page' : undefined}
                    className={cn(row, isActivePath(pathname, item.href) && 'text-brand')}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {categories.length > 0 && (
                <li className="flex">
                  <Link href={ROUTES.tracking} onClick={close} className={row}>
                    Seguí tu pedido
                  </Link>
                </li>
              )}
            </ul>
          </nav>

          <div className="mt-auto px-5 pb-8">
            <Link
              href={cta.href}
              onClick={close}
              className={cn(buttonVariants({ variant: 'primary' }), 'w-full justify-center')}
            >
              {cta.label}
            </Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
