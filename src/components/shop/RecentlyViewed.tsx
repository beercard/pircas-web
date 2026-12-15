'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder'
import { pathFor } from '@/lib/routes'
import { formatPrice } from '@/lib/shop/pricing'

type Item = {
  id: number
  slug: string
  name: string
  image: string | null
  price: number
  from: boolean
}

const KEY = 'pircas-vistos-v1'

/** "Seguí mirando": los últimos productos vistos en este navegador. */
export function RecentlyViewed({ current }: { current: Item }) {
  const [items, setItems] = useState<Item[]>([])
  useEffect(() => {
    try {
      const raw = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as Item[]
      const list = (Array.isArray(raw) ? raw : []).filter((i) => i?.id && i.id !== current.id)
      // Después de hidratar: el servidor no conoce el historial del navegador.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setItems(list.slice(0, 6))
      window.localStorage.setItem(KEY, JSON.stringify([current, ...list].slice(0, 12)))
    } catch {
      // Sin almacenamiento no hay historial.
    }
  }, [current])
  if (items.length < 2) return null
  return (
    <section className="bg-paper pb-10">
      <div className="container-site flex flex-col gap-4">
        <h2 className="text-xl tracking-[-0.02em] sm:text-2xl">Seguí mirando</h2>
        <ul className="-mx-gutter flex [scrollbar-width:none] gap-2 overflow-x-auto px-gutter sm:gap-3">
          {items.map((i) => (
            <li key={i.id} className="w-36 shrink-0 sm:w-44">
              <Link
                href={pathFor('products', i.slug)}
                className="flex h-full flex-col border border-ink/10 bg-white hover:border-ink/40"
              >
                <span className="relative block aspect-[4/3] bg-stone">
                  {i.image ? (
                    <Image
                      src={i.image}
                      alt=""
                      fill
                      sizes="176px"
                      className="object-contain object-center"
                    />
                  ) : (
                    <ImagePlaceholder />
                  )}
                </span>
                <span className="flex flex-col gap-1 p-2.5">
                  <span className="line-clamp-2 text-[0.8125rem] leading-snug">{i.name}</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {i.from && <span className="text-xs font-normal text-muted">desde </span>}
                    {formatPrice(i.price)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
