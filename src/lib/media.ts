import type { Media } from '@/payload-types'
import type { GalleryImage } from '@/components/ui/Gallery'

/**
 * Payload genera URLs absolutas (con serverURL). Para next/image se usan rutas
 * relativas del propio sitio (/api/media/file/…), así funcionan en cualquier dominio.
 */
export function mediaSrc(url: string | null | undefined): string | null {
  if (!url) return null
  const match = url.match(/^https?:\/\/[^/]+(\/api\/media\/file\/.*)$/)
  return match ? match[1] : url
}

export type MediaSizeName = keyof NonNullable<Media['sizes']>
/** Un tamaño generado por Payload o el archivo original. */
export type MediaVariantName = MediaSizeName | 'original'

export type MediaVariant = {
  name: MediaVariantName
  /** URL lista para usar (relativa si el archivo lo sirve el propio sitio). */
  url: string
  width: number | null
  height: number | null
}

/**
 * Orden de preferencia para fotos que se muestran grandes o recortadas con object-cover
 * (hero, bloques, tarjetas, galerías): primero los tamaños generados sin recorte, de mayor
 * a menor, y recién después el original. Así la foto se ve aunque el original esté dañado
 * (pasó con subidas desde el navegador a Vercel Blob: original de 0 bytes y tamaños bien).
 * next/image arma el srcset a partir de la URL elegida, así que 1920 px alcanza de sobra.
 */
export const LARGE_VARIANTS: readonly MediaVariantName[] = [
  'desktop',
  'tablet',
  'mobile',
  'original',
  'card',
  'thumbnail',
]

/**
 * Miniaturas de tienda (tarjetas, carrito, buscador): la foto entera. `card` y `thumbnail` ya
 * vienen recortados a 4:3 desde la subida, así que quedan para el final.
 */
export const CARD_VARIANTS: readonly MediaVariantName[] = [
  'mobile',
  'tablet',
  'desktop',
  'original',
  'card',
  'thumbnail',
]

/** Imagen para compartir (OpenGraph / JSON-LD): 1200×630 y si no, la más grande disponible. */
export const SHARE_VARIANTS: readonly MediaVariantName[] = [
  'og',
  'desktop',
  'tablet',
  'mobile',
  'original',
]

const isMediaDoc = (media: unknown): media is Media =>
  typeof media === 'object' && media !== null && 'id' in media

/** SVG y formatos sin tamaños generados: solo existe el original. */
const isVector = (m: Media) => m.mimeType === 'image/svg+xml'

/**
 * Tamaños utilizables de una foto, en el orden pedido. Se descartan los que no tienen URL
 * (Payload no genera recortes de fotos más chicas que el tamaño) y los de 0 bytes.
 * Si el campo llegó como ID (relación sin popular) o vacío, devuelve [].
 */
export function mediaVariants(
  media: Media | number | string | null | undefined,
  order: readonly MediaVariantName[] = LARGE_VARIANTS,
): MediaVariant[] {
  if (!isMediaDoc(media)) return []
  const seen = new Set<string>()
  const out: MediaVariant[] = []
  for (const name of order) {
    const file =
      name === 'original'
        ? media
        : isVector(media)
          ? null
          : (media.sizes?.[name] as NonNullable<Media['sizes']>[MediaSizeName] | undefined)
    if (!file?.url || file.filesize === 0) continue
    const url = mediaSrc(file.url)
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push({ name, url, width: file.width ?? null, height: file.height ?? null })
  }
  return out
}

/** Mejor versión disponible de una foto (o null si no hay ninguna que mostrar). */
export function mediaVariant(
  media: Media | number | string | null | undefined,
  order: readonly MediaVariantName[] = LARGE_VARIANTS,
): MediaVariant | null {
  return mediaVariants(media, order)[0] ?? null
}

/**
 * true si el campo trae una imagen que se puede mostrar: documento populado, de tipo
 * imagen y con al menos una URL. Sirve para no dibujar cajas vacías cuando la relación
 * llegó como ID, la foto se borró o es un PDF.
 */
export function hasMediaImage(media: Media | number | string | null | undefined): media is Media {
  if (!isMediaDoc(media)) return false
  if (media.mimeType && !media.mimeType.startsWith('image/')) return false
  return mediaVariant(media) !== null
}

/** URL de descarga de un archivo del CMS (PDF, imagen) o null si no hay. */
export function fileUrl(media: Media | number | null | undefined): string | null {
  return media && typeof media === 'object' ? mediaSrc(media.url) : null
}

/**
 * Convierte fotos del CMS (galerías con varias fotos) en imágenes serializables para el
 * componente cliente. El epígrafe es el de cada foto (Fotos y archivos → Epígrafe).
 * Usa el tamaño generado más grande (no el original) y omite las que no se pueden mostrar.
 */
export function toGalleryImages(
  items: (Media | number | null | undefined)[] | null | undefined,
): GalleryImage[] {
  return (items ?? []).flatMap((m) => {
    if (!hasMediaImage(m)) return []
    const v = mediaVariant(m)!
    return [
      {
        url: v.url,
        alt: m.alt ?? '',
        width: v.width ?? m.width ?? 1200,
        height: v.height ?? m.height ?? 900,
        caption: m.caption,
        focal:
          typeof m.focalX === 'number' && typeof m.focalY === 'number'
            ? `${m.focalX}% ${m.focalY}%`
            : undefined,
        ratio: m.openingRatio ?? null,
        unoptimized: isVector(m) || undefined,
      },
    ]
  })
}
