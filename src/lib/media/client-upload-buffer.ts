import { readFile } from 'node:fs/promises'

import type { CollectionBeforeChangeHook } from 'payload'

/**
 * Corrige las fotos que quedaban en blanco al subirlas desde el panel.
 *
 * Con la subida directa desde el navegador (clientUploads), Payload baja el archivo a un
 * temporal, lo optimiza (WebP, máx. 2560 px) y escribe el resultado en ese mismo temporal,
 * pero deja `req.file.data` vacío. El adaptador de Vercel Blob sube solo `data`, así que el
 * archivo original quedaba en 0 bytes (los tamaños generados sí se subían bien).
 *
 * Este hook corre antes que los del plugin de almacenamiento: carga el temporal ya
 * optimizado en `req.file.data` para que el original se suba completo.
 */
export const loadClientUploadBuffer: CollectionBeforeChangeHook = async ({ data, req }) => {
  const file = req.file as
    | { data?: Buffer; size?: number; tempFilePath?: string }
    | undefined
  if (file?.tempFilePath && !file.data?.length) {
    const buffer = await readFile(file.tempFilePath)
    if (!buffer.length) {
      throw new Error('La foto llegó vacía. Probá subirla de nuevo.')
    }
    file.data = buffer
    file.size = buffer.length
  }
  return data
}
