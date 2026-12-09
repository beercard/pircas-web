import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { createLocalReq } from 'payload'

import {
  linkRelated,
  startSession,
  upsertRows,
  type RowResult,
  withImportContext,
} from '../lib/shop/import/apply'
import { readWorkbook } from '../lib/shop/import/endpoint'
import { pickSheet } from '../lib/shop/import/parse'

/** Las categorías que pasan a ser un producto por modelo (pedido del 8/12/2026). */
const DOORS = new Set(['puertas exteriores', 'puertas interiores'])
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * Puertas exteriores y puertas placa: un producto por modelo, con el ancho como variante.
 * Importa SOLO las filas de esas categorías de la planilla (docs/Plantilla importacion
 * productos Pircas.xlsx), igual que la pantalla "Importar planilla". Los productos sueltos por
 * ancho pasan a ser medidas del modelo, salen de la tienda y su dirección redirige al modelo.
 * El resto de los productos no se toca. Los errores se registran sin frenar el despliegue.
 */
export async function up({ payload, req: migrationReq }: MigrateUpArgs): Promise<void> {
  const log = (msg: string) => payload.logger.info(`puertas_por_modelo: ${msg}`)
  await withImportContext({ skipWatermark: true, disableRevalidate: true }, async () => {
    try {
      const file = path.resolve(process.cwd(), 'docs/Plantilla importacion productos Pircas.xlsx')
      const sheet = pickSheet(await readWorkbook(await readFile(file)), 'Productos')
      if (!sheet) return log('no se encontró la hoja "Productos"; no se importa nada')
      const doors = sheet.rows.filter((r) => DOORS.has(fold(r.category)))
      // Misma conexión (y transacción) de la migración: si queda inactiva, la base la corta.
      const req = migrationReq ?? (await createLocalReq({}, payload))
      const session = await startSession(payload, req)
      const results: RowResult[] = []
      for (let i = 0; i < doors.length; i += 20)
        results.push(...(await upsertRows(payload, req, doors.slice(i, i + 20), {}, session)))
      const count = (a: string) => results.filter((r) => r.action === a).length
      const merged = results.reduce((n, r) => n + (r.merged ?? 0), 0)
      log(
        `${doors.length} puertas: ${count('created')} creadas, ${count('updated')} actualizadas, ${count('unchanged')} sin cambios, ${count('error')} con error; ${merged} productos sueltos por ancho pasaron a ser medidas`,
      )
      for (const r of results.filter((x) => x.action === 'error'))
        payload.logger.error(`puertas_por_modelo: ${r.code} ${r.name}: ${r.message}`)

      // "También te puede interesar": las puertas y los productos que las recomiendan.
      const touched = sheet.rows.filter(
        (r) => DOORS.has(fold(r.category)) || /puerta/i.test(r.related ?? ''),
      )
      let related = 0
      for (let i = 0; i < touched.length; i += 20)
        related += await linkRelated(payload, req, touched.slice(i, i + 20), sheet.rows)
      log(`${related} productos con "También te puede interesar" actualizado`)
    } catch (err) {
      payload.logger.error({ err }, 'puertas_por_modelo: la importación no se completó')
    }
  })
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Solo datos: los productos por ancho quedan como borrador y se pueden volver a publicar.
}
