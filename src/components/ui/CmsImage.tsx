import Image from 'next/image'

import type { Media } from '@/payload-types'
import { cn } from '@/lib/cn'
import { LARGE_VARIANTS, hasMediaImage, mediaVariant, type MediaVariantName } from '@/lib/media'

import { ImagePlaceholder } from './ImagePlaceholder'

type CmsImageProps = {
  media: Media | number | null | undefined
  /** `sizes` responsive para que el navegador descargue el ancho justo. */
  sizes: string
  className?: string
  /** Llena el contenedor (el padre debe tener position relative y alto). */
  fill?: boolean
  /** Foto principal de la página (LCP): se precarga (`preload` de next/image). */
  priority?: boolean
  alt?: string
  /**
   * Si no hay foto que mostrar (campo vacío, relación sin popular, archivo sin tamaños),
   * dibuja un fondo neutro con el isotipo en vez de nada. Solo con `fill` (tarjetas).
   */
  placeholder?: boolean
  /**
   * `contain`: la foto entera y centrada, sin recortes (fotos de producto con cualquier
   * proporción). Por defecto `cover`: llena el recuadro respetando el punto focal.
   */
  fit?: 'cover' | 'contain'
  /** Orden de preferencia de los tamaños generados (por defecto, sin recorte y de mayor a menor). */
  variants?: readonly MediaVariantName[]
}

/**
 * Imagen del CMS optimizada con next/image (AVIF/WebP, srcset, lazy loading)
 * respetando el punto focal elegido por el editor.
 *
 * La fuente es el tamaño generado más grande (desktop → tablet → mobile) y el original solo
 * si no hay tamaños: el original de algunas subidas a Vercel Blob quedó vacío (0 bytes) y el
 * optimizador respondía 502, mientras que los tamaños generados están bien.
 */
export function CmsImage({
  media,
  sizes,
  className,
  fill,
  priority,
  alt,
  placeholder,
  fit = 'cover',
  variants = LARGE_VARIANTS,
}: CmsImageProps) {
  const variant = hasMediaImage(media) ? mediaVariant(media, variants) : null
  if (!variant || !hasMediaImage(media)) {
    return placeholder && fill ? <ImagePlaceholder /> : null
  }

  const objectPosition =
    fit === 'cover' && typeof media.focalX === 'number' && typeof media.focalY === 'number'
      ? `${media.focalX}% ${media.focalY}%`
      : undefined
  const isSvg = media.mimeType === 'image/svg+xml'
  const style = objectPosition ? { objectPosition } : undefined

  if (fill) {
    return (
      <Image
        src={variant.url}
        alt={alt ?? media.alt ?? ''}
        fill
        sizes={sizes}
        preload={priority}
        unoptimized={isSvg}
        className={cn(
          fit === 'contain' ? 'object-contain object-center' : 'object-cover',
          className,
        )}
        style={style}
      />
    )
  }

  return (
    <Image
      src={variant.url}
      alt={alt ?? media.alt ?? ''}
      width={variant.width ?? media.width ?? 1200}
      height={variant.height ?? media.height ?? 800}
      sizes={sizes}
      preload={priority}
      unoptimized={isSvg}
      className={className}
      style={style}
    />
  )
}
