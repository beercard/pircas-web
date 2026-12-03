'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { X, ZoomIn } from 'lucide-react'
import Image from 'next/image'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { GalleryImage } from '@/components/ui/Gallery'
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder'
import { cn } from '@/lib/cn'
import { closestRatio } from '@/lib/shop/ratio'

/** Evento que emite el selector de medida de la ficha: `detail` = ancho ÷ alto elegido. */
export const MEASURE_EVENT = 'pircas:measure'

/** Galería de la ficha: se desliza con el dedo, miniaturas, contador y zoom a pantalla completa. */
export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [active, setActive] = useState(0)
  const [zoom, setZoom] = useState(false)
  const track = useRef<HTMLUListElement>(null)

  const goTo = useCallback((i: number) => {
    setActive(i)
    const el = track.current
    if (el) el.scrollTo({ left: el.clientWidth * i, behavior: 'smooth' })
  }, [])

  // Al elegir una medida, se muestra la foto de proporción más parecida (si las fotos la traen).
  useEffect(() => {
    const onMeasure = (e: Event) => {
      const wanted = (e as CustomEvent<number>).detail
      if (!(wanted > 0)) return
      const i = closestRatio(
        images.map((img) => img.ratio),
        wanted,
      )
      if (i >= 0) goTo(i)
    }
    window.addEventListener(MEASURE_EVENT, onMeasure)
    return () => window.removeEventListener(MEASURE_EVENT, onMeasure)
  }, [images, goTo])

  if (!images.length)
    return (
      <div className="relative aspect-[4/3]">
        <ImagePlaceholder />
      </div>
    )
  const current = images[Math.min(active, images.length - 1)]

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative -mx-gutter sm:mx-0">
        <ul
          ref={track}
          aria-label={`Fotos de ${name}`}
          onScroll={(e) => {
            const el = e.currentTarget
            const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
            if (i !== active && Math.abs(el.scrollLeft - i * el.clientWidth) < 4) setActive(i)
          }}
          className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto"
        >
          {images.map((img, i) => (
            <li
              key={img.url + i}
              className="relative aspect-[4/3] w-full shrink-0 snap-center bg-stone"
            >
              <Image
                src={img.url}
                alt={img.alt || name}
                fill
                priority={i === 0}
                loading={i === 0 ? undefined : 'lazy'}
                sizes="(min-width: 1024px) 50vw, 100vw"
                unoptimized={img.unoptimized}
                className="object-cover"
                style={img.focal ? { objectPosition: img.focal } : undefined}
              />
            </li>
          ))}
        </ul>
        {images.length > 1 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 bg-ink-deep/70 px-2.5 py-1 text-xs font-semibold text-white"
          >
            {active + 1} / {images.length}
          </span>
        )}
        <button
          type="button"
          onClick={() => setZoom(true)}
          aria-label="Ampliar foto"
          className="absolute top-3 right-3 flex size-11 items-center justify-center bg-white text-ink shadow-float hover:text-brand"
        >
          <ZoomIn aria-hidden="true" className="size-5" />
        </button>
      </div>
      {images.length > 1 && (
        <ul className="flex [scrollbar-width:none] gap-2 overflow-x-auto">
          {images.map((img, i) => (
            <li key={img.url + i} className="w-16 shrink-0 sm:w-20">
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-pressed={i === active}
                aria-label={`Ver imagen ${i + 1}${img.alt ? `: ${img.alt}` : ''}`}
                className={cn(
                  'relative block aspect-square w-full overflow-hidden border-2 bg-stone',
                  i === active ? 'border-brand' : 'border-transparent hover:border-ink/40',
                )}
              >
                <Image
                  src={img.url}
                  alt=""
                  fill
                  sizes="80px"
                  unoptimized={img.unoptimized}
                  className="object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog.Root open={zoom} onOpenChange={setZoom}>
        <Dialog.Portal>
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-0 z-[90] flex flex-col bg-white"
          >
            <div className="flex h-14 shrink-0 items-center justify-between px-4">
              <Dialog.Title className="truncate text-sm font-medium">{name}</Dialog.Title>
              <Dialog.Close
                aria-label="Cerrar"
                className="-mr-2 flex size-11 items-center justify-center"
              >
                <X aria-hidden="true" className="size-6" />
              </Dialog.Close>
            </div>
            {/* Foto grande que se recorre con el dedo o el mouse. */}
            <div className="flex-1 overflow-auto overscroll-contain">
              <div className="relative mx-auto aspect-[4/3] w-[180vw] lg:h-full lg:w-auto">
                <Image
                  src={current.url}
                  alt={current.alt || name}
                  fill
                  sizes="180vw"
                  unoptimized={current.unoptimized}
                  className="object-contain"
                />
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
