import { describe, expect, it } from 'vitest'

import type { Media } from '@/payload-types'
import {
  CARD_VARIANTS,
  SHARE_VARIANTS,
  hasMediaImage,
  mediaVariant,
  mediaVariants,
  toGalleryImages,
} from '@/lib/media'

const BLOB = 'https://abc123.public.blob.vercel-storage.com/c347/'

/** Foto subida desde el navegador a Vercel Blob (caso real: "mampara).webp"). */
const photo = (over: Partial<Media> = {}): Media => ({
  id: 136,
  alt: 'Mampara',
  updatedAt: '',
  createdAt: '',
  filename: 'mampara).webp',
  mimeType: 'image/webp',
  filesize: 62228,
  width: 896,
  height: 1196,
  url: `${BLOB}mampara).webp`,
  sizes: {
    thumbnail: { url: `${BLOB}mampara)-400x300.webp`, width: 400, height: 300, filesize: 9000 },
    card: { url: `${BLOB}mampara)-768x576.webp`, width: 768, height: 576, filesize: 30000 },
    mobile: { url: `${BLOB}mampara)-828x1105.webp`, width: 828, height: 1105, filesize: 45000 },
    tablet: { url: `${BLOB}mampara)-896x1196.webp`, width: 896, height: 1196, filesize: 50000 },
    desktop: { url: `${BLOB}mampara)-896x1196.webp`, width: 896, height: 1196, filesize: 50000 },
    og: { url: `${BLOB}mampara)-1200x630.jpg`, width: 1200, height: 630, filesize: 40000 },
  },
  ...over,
})

describe('selección de tamaños de foto', () => {
  it('prefiere el tamaño generado más grande antes que el original', () => {
    const v = mediaVariant(photo())
    expect(v).toEqual({
      name: 'desktop',
      url: `${BLOB}mampara)-896x1196.webp`,
      width: 896,
      height: 1196,
    })
  })

  it('no repite URLs iguales (desktop y tablet pueden ser el mismo archivo)', () => {
    const names = mediaVariants(photo()).map((v) => v.name)
    expect(names).toEqual(['desktop', 'mobile', 'original', 'card', 'thumbnail'])
  })

  it('salta tamaños faltantes o de 0 bytes y usa el siguiente', () => {
    const m = photo({
      sizes: {
        desktop: { url: null },
        tablet: { url: `${BLOB}x-1280.webp`, width: 1280, height: 960, filesize: 0 },
        mobile: { url: `${BLOB}x-828.webp`, width: 828, height: 621, filesize: 1 },
      },
    })
    expect(mediaVariant(m)?.url).toBe(`${BLOB}x-828.webp`)
  })

  it('usa el original solo si no hay tamaños (y nunca uno de 0 bytes)', () => {
    expect(mediaVariant(photo({ sizes: {} }))?.name).toBe('original')
    expect(mediaVariant(photo({ sizes: {}, filesize: 0 }))).toBeNull()
  })

  it('tarjetas de tienda: la foto entera, y el recorte 4:3 solo si no hay otra', () => {
    expect(mediaVariant(photo(), CARD_VARIANTS)?.name).toBe('mobile')
    const onlyCard = photo({ url: null, sizes: { card: photo().sizes!.card } })
    expect(mediaVariant(onlyCard, CARD_VARIANTS)?.name).toBe('card')
  })

  it('compartir: og y si falta, la más grande', () => {
    expect(mediaVariant(photo(), SHARE_VARIANTS)?.name).toBe('og')
    const noOg = photo({ sizes: { ...photo().sizes, og: { url: null } } })
    expect(mediaVariant(noOg, SHARE_VARIANTS)?.name).toBe('desktop')
  })

  it('SVG: solo el original', () => {
    const svg = photo({ mimeType: 'image/svg+xml', url: '/api/media/file/logo.svg' })
    expect(mediaVariants(svg).map((v) => v.name)).toEqual(['original'])
  })

  it('archivos locales: devuelve rutas relativas del sitio', () => {
    const local = photo({
      url: 'http://localhost:3000/api/media/file/Ventiluz%20linea%20economica.webp',
      sizes: {
        desktop: {
          url: 'http://localhost:3000/api/media/file/Ventiluz%20linea%20economica-1088x976.webp',
          width: 1088,
          height: 976,
        },
      },
    })
    expect(mediaVariant(local)?.url).toBe(
      '/api/media/file/Ventiluz%20linea%20economica-1088x976.webp',
    )
  })
})

describe('fotos sin popular o vacías', () => {
  it('ID, null o sin URLs: no hay nada que mostrar', () => {
    for (const m of [null, undefined, 136, '136']) {
      expect(hasMediaImage(m)).toBe(false)
      expect(mediaVariant(m)).toBeNull()
    }
    expect(hasMediaImage(photo({ url: null, sizes: {} }))).toBe(false)
  })

  it('un PDF no es una imagen', () => {
    expect(hasMediaImage(photo({ mimeType: 'application/pdf', sizes: {} }))).toBe(false)
  })

  it('galerías: usan el tamaño generado y omiten lo que no se puede mostrar', () => {
    const imgs = toGalleryImages([photo(), 12, null, photo({ id: 2, url: null, sizes: {} })])
    expect(imgs).toHaveLength(1)
    expect(imgs[0]).toMatchObject({
      url: `${BLOB}mampara)-896x1196.webp`,
      width: 896,
      height: 1196,
      alt: 'Mampara',
    })
    expect(imgs[0].unoptimized).toBeUndefined()
  })
})
