import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
  PayloadRequest,
} from 'payload'

import { revalidateTag } from 'next/cache'

import { collectionTag, globalTag, CACHE_TAGS } from '@/lib/cache-tags'

/**
 * Invalida el caché de Next para las etiquetas dadas.
 *
 * Los hooks también se ejecutan fuera de Next (seed, migraciones, `payload run`),
 * donde `revalidateTag` lanza un error: en ese caso se ignora sin romper la operación.
 */
export function revalidate(tags: string[], req?: PayloadRequest): void {
  if (req?.context?.disableRevalidate) return
  for (const tag of new Set(tags)) {
    try {
      // `expire: 0` expira de inmediato: el editor ve el cambio en la siguiente visita.
      revalidateTag(tag, { expire: 0 })
    } catch (_err) {
      // Fuera del runtime de Next.js: no hay caché que invalidar.
    }
  }
  req?.payload.logger.debug({ tags }, 'cache revalidated')
}

/**
 * Contenido que guarda enlaces o relaciones populadas (título y slug) hacia otras colecciones:
 * menú, footer, home, listados y páginas armadas con secciones. Si cambia el slug o el nombre
 * de un producto/línea/proyecto/página, estos cachés quedarían con la URL vieja (→ 404).
 */
const LINK_HOLDERS = [
  collectionTag('pages'),
  globalTag('header'),
  globalTag('footer'),
  globalTag('homepage'),
  globalTag('archive-pages'),
]

/** Globals que populan relaciones a una colección concreta. */
const RELATED_GLOBALS: Record<string, string[]> = {
  'product-lines': [globalTag('advisor')],
  products: [globalTag('forms-settings')],
  'product-categories': [globalTag('forms-settings')],
}

const LINKABLE = new Set([
  'pages',
  'products',
  'product-lines',
  'product-categories',
  'projects',
  'project-categories',
])

/** Etiquetas que invalida un cambio en la colección `slug`. */
export function collectionRevalidationTags(slug: string, dependents: string[] = []): string[] {
  return [
    ...new Set([
      collectionTag(slug),
      ...dependents.map(collectionTag),
      ...(LINKABLE.has(slug) ? LINK_HOLDERS : []),
      ...(RELATED_GLOBALS[slug] ?? []),
      CACHE_TAGS.sitemap,
    ]),
  ]
}

type WithStatus = { _status?: string | null } | null | undefined

/**
 * Un autoguardado de un borrador que nunca estuvo publicado (o que ya era borrador)
 * no cambia nada de lo que ve el público: no hace falta vaciar el caché cada 800 ms.
 * Publicar, despublicar y guardar sin borradores siempre revalidan.
 */
export const isDraftOnlyChange = (doc: WithStatus, previousDoc: WithStatus): boolean =>
  doc?._status === 'draft' && previousDoc?._status !== 'published'

/**
 * Hooks de revalidación para una colección. Además de su propia etiqueta,
 * invalida las colecciones que la muestran (ej: un producto aparece en líneas y proyectos)
 * y el contenido que la enlaza (menú, footer, home, páginas).
 */
export function revalidateCollectionHooks(
  slug: string,
  dependents: string[] = [],
): {
  afterChange: CollectionAfterChangeHook[]
  afterDelete: CollectionAfterDeleteHook[]
} {
  const tags = collectionRevalidationTags(slug, dependents)
  return {
    afterChange: [
      ({ doc, previousDoc, req }) => {
        if (!isDraftOnlyChange(doc, previousDoc)) revalidate(tags, req)
        return doc
      },
    ],
    afterDelete: [
      ({ doc, req }) => {
        revalidate(tags, req)
        return doc
      },
    ],
  }
}

export const revalidateGlobalHook =
  (slug: string, extraTags: string[] = []): GlobalAfterChangeHook =>
  ({ doc, previousDoc, req }) => {
    if (!isDraftOnlyChange(doc, previousDoc)) revalidate([globalTag(slug), ...extraTags], req)
    return doc
  }
