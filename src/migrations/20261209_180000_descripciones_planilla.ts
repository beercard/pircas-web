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

/**
 * Planilla del 9/12/2026 (docs/importaciones/Importacion tienda Pircas 9-12-2026.xlsx):
 * descripciones de puerta balcón, puertas, portones, placas y mamparas, mamparas con y sin
 * instalación y nombres ajustados. Se importa entera, igual que la pantalla "Importar
 * planilla" (sin sacar productos de la tienda). Los errores se registran sin frenar el
 * despliegue: se puede repetir desde el panel con el mismo archivo.
 */
export async function up({ payload, req: migrationReq }: MigrateUpArgs): Promise<void> {
  const log = (msg: string) => payload.logger.info(`descripciones_planilla: ${msg}`)
  await withImportContext({ skipWatermark: true, disableRevalidate: true }, async () => {
    try {
      const file = path.resolve(
        process.cwd(),
        'docs/importaciones/Importacion tienda Pircas 9-12-2026.xlsx',
      )
      const sheet = pickSheet(await readWorkbook(await readFile(file)), 'Productos')
      if (!sheet) return log('no se encontró la hoja "Productos"; no se importa nada')
      for (const i of sheet.issues) log(`aviso: ${i.message}`)
      // Misma conexión (y transacción) de la migración: si queda inactiva, la base la corta.
      const req = migrationReq ?? (await createLocalReq({}, payload))
      const session = await startSession(payload, req)
      const results: RowResult[] = []
      for (let i = 0; i < sheet.rows.length; i += 20)
        results.push(...(await upsertRows(payload, req, sheet.rows.slice(i, i + 20), {}, session)))
      const count = (a: string) => results.filter((r) => r.action === a).length
      log(
        `${sheet.rows.length} productos: ${count('created')} creados, ${count('updated')} actualizados, ${count('unchanged')} sin cambios, ${count('error')} con error`,
      )
      for (const r of results.filter((x) => x.action === 'error'))
        payload.logger.error(`descripciones_planilla: ${r.code} ${r.name}: ${r.message}`)
      let related = 0
      for (let i = 0; i < sheet.rows.length; i += 20)
        related += await linkRelated(payload, req, sheet.rows.slice(i, i + 20), sheet.rows)
      log(`${related} productos con "También te puede interesar" actualizado`)
    } catch (err) {
      payload.logger.error({ err }, 'descripciones_planilla: la importación no se completó')
    }
  })
}

export async function down(_args: MigrateDownArgs): Promise<void> {}
