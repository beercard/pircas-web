import ExcelJS from 'exceljs'
import { APIError, type Endpoint } from 'payload'
import { z } from 'zod'

import {
  hideProducts,
  linkRelated,
  missingFromSheet,
  previewRows,
  startSession,
  upsertRows,
} from './apply'
import {
  COLUMN_LABELS,
  parseSheet,
  pickSheet,
  rowCodes,
  type ImportRow,
  type ParsedSheet,
} from './parse'

/** Máximo de filas por tanda (cada tanda es una llamada; Vercel corta a los 60 s). */
export const IMPORT_BATCH = 20
const MAX_FILE_BYTES = 3 * 1024 * 1024

/** Lee todas las hojas del Excel (valores calculados, no fórmulas). */
export async function readWorkbook(buffer: Buffer): Promise<ParsedSheet[]> {
  const wb = new ExcelJS.Workbook()
  // exceljs tipa el Buffer de Node viejo; el contenido es el mismo.
  await wb.xlsx.load(buffer as unknown as ArrayBuffer)
  return wb.worksheets.map((ws) => {
    const values: unknown[][] = []
    ws.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      const cells = Array.isArray(row.values) ? row.values.slice(1) : []
      values[rowNumber - 1] = cells
    })
    for (let i = 0; i < values.length; i++) values[i] ??= []
    return parseSheet(ws.name, values)
  })
}

const rowSchema = z.object({
  row: z.number().int(),
  code: z.string().min(1).max(60),
  category: z.string().min(1).max(120),
  subcategory: z.string().max(120).nullable(),
  name: z.string().min(1).max(200),
  variant: z.string().max(120).nullable(),
  availability: z.enum(['in_stock', 'made_to_order']).nullable(),
  price: z.number().positive().max(1e10).nullable(),
  cashPrice: z.number().positive().max(1e10).nullable(),
  mosquitero: z.number().positive().max(1e10).nullable(),
  reja: z.number().positive().max(1e10).nullable(),
  dvhPrice: z.number().positive().max(1e10).nullable(),
  photo: z.string().max(200).nullable(),
  hasPhoto: z.boolean(),
  description: z.string().max(20000).nullable(),
  related: z.string().max(2000).nullable(),
  handing: z.string().max(120).nullable().optional(),
  sizes: z
    .array(
      z.object({
        row: z.number().int(),
        code: z.string().min(1).max(60),
        measure: z.string().min(1).max(40),
        price: z.number().positive().max(1e10).nullable(),
        cashPrice: z.number().positive().max(1e10).nullable(),
        availability: z.enum(['in_stock', 'made_to_order']).nullable(),
      }),
    )
    .max(40)
    .optional(),
}) satisfies z.ZodType<ImportRow>

const bodySchema = z.discriminatedUnion('phase', [
  z.object({
    phase: z.literal('preview'),
    /** Excel en base64. */
    file: z.string().min(10),
    sheet: z.string().max(100).optional(),
  }),
  z.object({
    phase: z.literal('upsert'),
    rows: z.array(rowSchema).min(1).max(IMPORT_BATCH),
    replacePhotos: z.boolean().optional(),
  }),
  z.object({
    phase: z.literal('related'),
    rows: z.array(rowSchema).min(1).max(IMPORT_BATCH),
    all: z.array(rowSchema).min(1).max(3000),
  }),
  z.object({
    phase: z.literal('hide'),
    ids: z.array(z.number().int().positive()).max(IMPORT_BATCH),
  }),
])

/**
 * POST /api/products/import — importación de la planilla de productos, en fases:
 *   preview → lee el Excel y devuelve las filas y qué va a pasar (no guarda nada).
 *   upsert  → crea/actualiza una tanda de productos.
 *   related → completa "También te puede interesar" de una tanda.
 *   hide    → saca de la tienda productos que no están en la planilla.
 */
export const importProductsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/import',
  method: 'post',
  handler: async (req) => {
    if (!req.user) throw new APIError('No autorizado.', 401)
    const parsed = bodySchema.safeParse(await req.json?.().catch(() => null))
    if (!parsed.success) throw new APIError('Pedido inválido.', 400)
    const body = parsed.data
    const { payload } = req

    if (body.phase === 'preview') {
      const buffer = Buffer.from(body.file, 'base64')
      if (buffer.length > MAX_FILE_BYTES)
        throw new APIError('El archivo es muy grande (máximo 3 MB).', 400)
      let sheets: ParsedSheet[]
      try {
        sheets = await readWorkbook(buffer)
      } catch {
        throw new APIError('No se pudo leer el archivo. Tiene que ser un Excel (.xlsx).', 400)
      }
      const sheet = pickSheet(sheets, body.sheet)
      const summary = sheets.map((s) => ({
        name: s.name,
        rows: s.rows.length,
        missing: s.missingColumns.map((k) => COLUMN_LABELS[k]),
      }))
      if (!sheet) {
        return Response.json({
          ok: false,
          sheets: summary,
          error:
            'Ninguna hoja tiene las columnas necesarias: Código, Categoría, Producto y Precio lista.',
        })
      }
      const plan = await previewRows(payload, req, sheet.rows)
      const missing = await missingFromSheet(
        payload,
        req,
        sheet.rows.flatMap(rowCodes),
      )
      return Response.json({
        ok: true,
        sheets: summary,
        sheet: sheet.name,
        rows: sheet.rows,
        issues: sheet.issues.map((i) => i.message),
        columns: (Object.entries(sheet.columns) as [keyof typeof COLUMN_LABELS, number][])
          .sort((a, b) => a[1] - b[1])
          .map(([k]) => COLUMN_LABELS[k]),
        plan,
        missing,
        batch: IMPORT_BATCH,
      })
    }

    if (body.phase === 'upsert') {
      const session = await startSession(payload, req)
      const results = await upsertRows(
        payload,
        req,
        body.rows,
        { replacePhotos: body.replacePhotos },
        session,
      )
      return Response.json({ ok: true, results })
    }

    if (body.phase === 'related') {
      const updated = await linkRelated(payload, req, body.rows, body.all)
      return Response.json({ ok: true, updated })
    }

    const hidden = await hideProducts(payload, req, body.ids)
    return Response.json({ ok: true, hidden })
  },
}
