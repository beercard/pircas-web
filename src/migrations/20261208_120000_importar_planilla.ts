import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { createLocalReq } from 'payload'

import {
  hideProducts,
  linkRelated,
  missingFromSheet,
  startSession,
  upsertRows,
  type RowResult,
  withImportContext,
} from '../lib/shop/import/apply'
import { readWorkbook } from '../lib/shop/import/endpoint'
import { pickSheet } from '../lib/shop/import/parse'

/**
 * Primera carga de la tienda por medida (pedido del 8/12/2026): importa la hoja "Productos"
 * de la planilla (docs/Plantilla importacion productos Pircas.xlsx) igual que la pantalla
 * "Importar planilla" del panel, y saca de la tienda lo que no está en ella (queda como
 * borrador). Después, el menú del sitio deja de enlazar a "Rejas", que ya no es categoría.
 *
 * Solo datos. Cada guardado va en su propia transacción y los errores se registran sin
 * frenar el despliegue: la importación se puede repetir desde el panel con el mismo archivo.
 */
export async function up({ payload, req: migrationReq }: MigrateUpArgs): Promise<void> {
  const log = (msg: string) => payload.logger.info(`importar_planilla: ${msg}`)

  await withImportContext({ skipWatermark: true, disableRevalidate: true }, async () => {
  try {
    const file = path.resolve(process.cwd(), 'docs/Plantilla importacion productos Pircas.xlsx')
    const sheet = pickSheet(await readWorkbook(await readFile(file)), 'Productos')
    if (!sheet) {
      log('no se encontró la hoja "Productos"; no se importa nada')
    } else {
      // La misma conexión (y transacción) de la migración: si queda esperando sin uso,
      // la base la corta a los 5 minutos y el build falla.
      const req = migrationReq ?? (await createLocalReq({}, payload))
      const session = await startSession(payload, req)
      const results: RowResult[] = []
      for (let i = 0; i < sheet.rows.length; i += 20) {
        results.push(...(await upsertRows(payload, req, sheet.rows.slice(i, i + 20), {}, session)))
      }
      const count = (a: string) => results.filter((r) => r.action === a).length
      log(
        `${count('created')} creados, ${count('updated')} actualizados, ${count('unchanged')} sin cambios, ${count('error')} con error`,
      )
      for (const r of results.filter((x) => x.action === 'error'))
        payload.logger.error(`importar_planilla: ${r.code} ${r.name}: ${r.message}`)

      let related = 0
      for (let i = 0; i < sheet.rows.length; i += 20)
        related += await linkRelated(payload, req, sheet.rows.slice(i, i + 20), sheet.rows)
      log(`${related} productos con "También te puede interesar"`)

      // Solo si la carga salió bien: si no, los productos anteriores siguen a la venta.
      if (count('error') === 0) {
        const missing = await missingFromSheet(
          payload,
          req,
          sheet.rows.map((r) => r.code),
        )
        const hidden = await hideProducts(
          payload,
          req,
          missing.map((m) => m.id),
        )
        log(`${hidden} productos que no están en la planilla salieron de la tienda`)
      }
      log(
        `${results.filter((r) => r.photo === 'none').length} productos sin foto: ${results
          .filter((r) => r.photo === 'none')
          .map((r) => r.code)
          .join(' ')}`,
      )
    }
  } catch (err) {
    payload.logger.error({ err }, 'importar_planilla: la importación no se completó')
  }
  })

  // Menú del sitio: "Rejas" ya no es una categoría → "Puerta balcón".
  try {
    const header = await payload.findGlobal({
      slug: 'header',
      depth: 0,
      overrideAccess: true,
      req: migrationReq,
    })
    let changed = false
    const navigation = (header.navigation ?? []).map((item) => ({
      ...item,
      megaMenu: item.megaMenu
        ? {
            ...item.megaMenu,
            columns: (item.megaMenu.columns ?? []).map((col) => ({
              ...col,
              links: (col.links ?? []).map((l) => {
                if (!/categoria=rejas\b/.test(l.link?.url ?? '')) return l
                changed = true
                return {
                  ...l,
                  link: {
                    ...l.link,
                    type: 'custom' as const,
                    label: 'Puerta balcón',
                    url: '/productos?categoria=puerta-balcon',
                  },
                }
              }),
            })),
          }
        : item.megaMenu,
    }))
    if (changed) {
      await payload.updateGlobal({
        slug: 'header',
        data: { navigation },
        overrideAccess: true,
        req: migrationReq,
        context: { disableRevalidate: true },
      })
      log('menú: "Rejas" reemplazado por "Puerta balcón"')
    }
  } catch (err) {
    payload.logger.error({ err }, 'importar_planilla: no se pudo actualizar el menú')
  }
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Solo datos: los productos anteriores se pueden volver a publicar desde el panel.
}
