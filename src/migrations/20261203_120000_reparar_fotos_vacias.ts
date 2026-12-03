import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { repairEmptyOriginal, type MediaRow } from '../lib/media/repair-empty-originals'

/**
 * Repara las fotos subidas desde el panel cuyo archivo original quedó vacío en Vercel Blob
 * (se veían en blanco en el sitio). Solo de datos: no cambia el esquema. Nunca frena el
 * despliegue: si una foto no se puede reparar, se registra y se sigue.
 */
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) {
    payload.logger.info('reparar_fotos_vacias: sin BLOB_READ_WRITE_TOKEN, nada para reparar')
    return
  }

  const res = await db.execute(sql`
    SELECT id, filename, mime_type, prefix, _objectkey, url,
      sizes_thumbnail_filename, sizes_thumbnail_url, sizes_thumbnail_width, sizes_thumbnail_mime_type,
      sizes_card_filename, sizes_card_url, sizes_card_width, sizes_card_mime_type,
      sizes_mobile_filename, sizes_mobile_url, sizes_mobile_width, sizes_mobile_mime_type,
      sizes_tablet_filename, sizes_tablet_url, sizes_tablet_width, sizes_tablet_mime_type,
      sizes_desktop_filename, sizes_desktop_url, sizes_desktop_width, sizes_desktop_mime_type,
      sizes_og_filename, sizes_og_url, sizes_og_width, sizes_og_mime_type
    FROM media WHERE _objectkey IS NOT NULL AND url IS NOT NULL
  `)
  const rows = (res as unknown as { rows: Record<string, unknown>[] }).rows ?? []

  let fixed = 0
  for (const r of rows) {
    const size = (n: string) => ({
      filename: (r[`sizes_${n}_filename`] as string) ?? null,
      url: (r[`sizes_${n}_url`] as string) ?? null,
      width: r[`sizes_${n}_width`] == null ? null : Number(r[`sizes_${n}_width`]),
      mimeType: (r[`sizes_${n}_mime_type`] as string) ?? null,
    })
    const row: MediaRow = {
      id: Number(r.id),
      filename: (r.filename as string) ?? null,
      mimeType: (r.mime_type as string) ?? null,
      prefix: (r.prefix as string) ?? null,
      objectKey: (r._objectkey as string) ?? null,
      url: (r.url as string) ?? null,
      sizes: {
        thumbnail: size('thumbnail'),
        card: size('card'),
        mobile: size('mobile'),
        tablet: size('tablet'),
        desktop: size('desktop'),
        og: size('og'),
      },
    }
    try {
      const result = await repairEmptyOriginal(row, token)
      if (!result) continue
      const oldKey = `/${row.objectKey}/`
      const newKey = `/${result.objectKey}/`
      await db.execute(sql`
        UPDATE media SET
          _objectkey = ${result.objectKey},
          filesize = ${result.filesize},
          url = replace(url, ${oldKey}, ${newKey}),
          sizes_thumbnail_url = replace(sizes_thumbnail_url, ${oldKey}, ${newKey}),
          sizes_card_url = replace(sizes_card_url, ${oldKey}, ${newKey}),
          sizes_mobile_url = replace(sizes_mobile_url, ${oldKey}, ${newKey}),
          sizes_tablet_url = replace(sizes_tablet_url, ${oldKey}, ${newKey}),
          sizes_desktop_url = replace(sizes_desktop_url, ${oldKey}, ${newKey}),
          sizes_og_url = replace(sizes_og_url, ${oldKey}, ${newKey}),
          updated_at = now()
        WHERE id = ${row.id}
      `)
      fixed++
    } catch (err) {
      payload.logger.error({ err, media: row.id }, 'reparar_fotos_vacias: no se pudo reparar')
    }
  }
  payload.logger.info(`reparar_fotos_vacias: ${fixed} de ${rows.length} fotos reparadas`)
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Solo repara datos: no hay nada que deshacer.
}
