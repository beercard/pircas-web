import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { CACHE_TAGS } from '@/lib/cache-tags'

export const getPayloadClient = (): Promise<Payload> => getPayload({ config: configPromise })

/** ¿Está activo el modo borrador (vista previa de un editor)? */
export const isDraftMode = cache(async (): Promise<boolean> => {
  try {
    return (await draftMode()).isEnabled
  } catch {
    return false // fuera de un request (build, scripts)
  }
})

export type QueryContext = { payload: Payload; draft: boolean }

/**
 * Ejecuta una consulta al CMS con caché de datos de Next etiquetada.
 * - En modo borrador no se cachea (el editor ve los cambios al instante).
 * - Los hooks `afterChange` del CMS invalidan las etiquetas → el sitio se actualiza sin redeploy.
 */
/** Vencimiento máximo del caché de datos fuera de Vercel (segundos). */
const CACHE_FALLBACK_SECONDS = Number(process.env.CACHE_REVALIDATE_SECONDS) || 300

export async function cachedQuery<T>(
  key: string[],
  tags: string[],
  fn: (ctx: QueryContext) => Promise<T>,
): Promise<T> {
  const draft = await isDraftMode()
  if (draft) return fn({ payload: await getPayloadClient(), draft: true })

  // La versión del despliegue va en la clave: una migración puede cambiar los datos, y sin esto
  // el sitio nuevo seguiría mostrando lo que cacheó el anterior.
  const version = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || 'local'
  return unstable_cache(
    async () => fn({ payload: await getPayloadClient(), draft: false }),
    [version, ...key],
    {
      tags: [...tags, CACHE_TAGS.all],
      // Fuera de Vercel (Hostinger) el servidor puede correr en varios procesos y el aviso de
      // "cambió algo" del panel llega a uno solo: los demás se ponen al día en unos minutos.
      // No bajarlo mucho: cada vencimiento vuelve a leer el catálogo y gasta transferencia de la base.
      revalidate: process.env.VERCEL ? false : CACHE_FALLBACK_SECONDS,
    },
  )()
}

/**
 * Opciones de lectura según el modo:
 * - Público: aplica las reglas de acceso (solo publicado).
 * - Borrador: lee la última versión, incluidos borradores.
 */
export const readOptions = (draft: boolean) =>
  draft
    ? ({ draft: true, overrideAccess: true } as const)
    : ({ draft: false, overrideAccess: false } as const)
