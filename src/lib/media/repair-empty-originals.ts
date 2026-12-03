import { randomUUID } from 'node:crypto'

import { put } from '@vercel/blob'

/**
 * Repara las fotos cuyo archivo original quedó en 0 bytes en Vercel Blob (subidas desde el
 * panel antes de la corrección de `client-upload-buffer.ts`). Los tamaños generados sí están
 * bien, así que el original se reconstruye con el tamaño más grande disponible.
 *
 * Todo se copia a una carpeta nueva (`_objectKey` nuevo): así las URLs cambian y ningún
 * navegador ni CDN sigue mostrando la versión vacía que tenía en caché.
 */

const SIZES = ['thumbnail', 'card', 'mobile', 'tablet', 'desktop', 'og'] as const

export type MediaRow = {
  id: number
  filename: string | null
  mimeType: string | null
  prefix: string | null
  objectKey: string | null
  url: string | null
  sizes: Partial<
    Record<
      (typeof SIZES)[number],
      { filename: string | null; url: string | null; width: number | null; mimeType: string | null }
    >
  >
}

export type RepairResult = {
  id: number
  objectKey: string
  filesize: number
  urls: { url: string; thumbnailURL: string | null; sizes: Record<string, string> }
}

async function download(url: string): Promise<Buffer | null> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) return null
  return Buffer.from(await res.arrayBuffer())
}

/** ¿El original está vacío (o no existe)? */
export async function originalIsEmpty(url: string): Promise<boolean> {
  const res = await fetch(url, { method: 'GET', cache: 'no-store' })
  if (!res.ok) return true
  const buf = await res.arrayBuffer()
  return buf.byteLength === 0
}

/** Cambia la carpeta (`/<objectKey>/`) de una URL de Blob. */
export function swapObjectKey(url: string, oldKey: string, newKey: string): string {
  return url.replace(`/${oldKey}/`, `/${newKey}/`)
}

/** Tamaño más grande con el mismo formato que el original: sirve como nuevo original. */
export function pickLargestSize(row: MediaRow) {
  return SIZES.map((name) => ({ name, ...row.sizes[name] }))
    .filter((s) => s.url && s.filename && (!row.mimeType || s.mimeType === row.mimeType))
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]
}

export async function repairEmptyOriginal(
  row: MediaRow,
  token: string,
): Promise<RepairResult | null> {
  if (!row.url || !row.filename || !row.objectKey) return null
  if (!(await originalIsEmpty(row.url))) return null

  const largest = pickLargestSize(row)
  if (!largest?.url) return null
  const original = await download(largest.url)
  if (!original?.length) return null

  const newKey = randomUUID()
  const folder = [row.prefix, newKey].filter(Boolean).join('/')
  const upload = (filename: string, body: Buffer, contentType: string) =>
    put(`${folder}/${filename}`, body, {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
      contentType,
      token,
    })

  // Primero los tamaños (si alguno falla, no se toca la base y la foto queda como estaba).
  const sizes: Record<string, string> = {}
  for (const name of SIZES) {
    const s = row.sizes[name]
    if (!s?.url || !s.filename) continue
    const body = name === largest.name ? original : await download(s.url)
    if (!body?.length) throw new Error(`no se pudo leer el tamaño ${name}`)
    await upload(s.filename, body, s.mimeType || 'image/webp')
    sizes[name] = swapObjectKey(s.url, row.objectKey, newKey)
  }
  await upload(row.filename, original, row.mimeType || 'image/webp')

  return {
    id: row.id,
    objectKey: newKey,
    filesize: original.length,
    urls: {
      url: swapObjectKey(row.url, row.objectKey, newKey),
      thumbnailURL: sizes.thumbnail ?? null,
      sizes,
    },
  }
}
