/**
 * Lectura de la planilla de productos (formato "Carga de productos ecommerce Pircas").
 * Módulo puro: recibe las filas ya leídas del Excel (valores, no fórmulas) y devuelve
 * productos normalizados. Las columnas se reconocen por el encabezado, no por la posición,
 * así que se pueden reordenar o agregar columnas de trabajo sin romper la importación.
 */

export type ImportAvailability = 'in_stock' | 'made_to_order'

/** Una medida de un producto con varias (filas con el mismo nombre; la medida en "Variante"). */
export type ImportSize = {
  row: number
  code: string
  /** "0,80 x 2,00" tal como viene en la columna Variante. */
  measure: string
  price: number | null
  cashPrice: number | null
  availability: ImportAvailability | null
}

export type ImportRow = {
  /** Fila del Excel (para los mensajes). */
  row: number
  code: string
  category: string
  subcategory: string | null
  name: string
  variant: string | null
  availability: ImportAvailability | null
  price: number | null
  cashPrice: number | null
  mosquitero: number | null
  reja: number | null
  dvhPrice: number | null
  photo: string | null
  /** false = la planilla dice que todavía no hay foto ("¿Hay foto?" = No). */
  hasPhoto: boolean
  description: string | null
  related: string | null
  /** Columna "Mano de apertura" ("Derecha / Izquierda"): elección sin cambio de precio. */
  handing?: string | null
  /**
   * Producto con varias medidas: las filas que comparten el nombre y traen la medida en
   * "Variante" se juntan en un solo producto (cada una es una medida con su código y precio).
   */
  sizes?: ImportSize[]
}

export type ColumnKey = Exclude<keyof ImportRow, 'row' | 'hasPhoto' | 'sizes'> | 'hasPhoto'

/** Encabezados aceptados (sin tildes ni mayúsculas; alcanza con que empiecen así). */
const COLUMNS: Record<ColumnKey, string[]> = {
  code: ['codigo', 'sku'],
  category: ['categoria'],
  subcategory: ['subcategoria'],
  name: ['producto', 'nombre del producto', 'nombre'],
  variant: ['variante'],
  availability: ['disponibilidad'],
  price: ['precio lista', 'precio de lista'],
  cashPrice: ['precio efectivo', 'precio en efectivo', 'precio contado'],
  mosquitero: ['mosquitero'],
  reja: ['reja'],
  dvhPrice: ['precio con dvh', 'precio dvh'],
  photo: ['foto'],
  hasPhoto: ['hay foto'],
  description: ['descripcion'],
  related: ['productos afines', 'afines'],
  handing: ['mano de apertura', 'mano'],
}

export const REQUIRED_COLUMNS: ColumnKey[] = ['code', 'category', 'name', 'price']

export const COLUMN_LABELS: Record<ColumnKey, string> = {
  code: 'Código',
  category: 'Categoría',
  subcategory: 'Subcategoría',
  name: 'Producto',
  variant: 'Variante',
  availability: 'Disponibilidad',
  price: 'Precio lista (3 cuotas)',
  cashPrice: 'Precio efectivo',
  mosquitero: 'Mosquitero',
  reja: 'Reja 3/8"',
  dvhPrice: 'Precio con DVH',
  photo: 'Foto (nombre de archivo)',
  hasPhoto: '¿Hay foto?',
  description: 'Descripción completa',
  related: 'Productos afines',
  handing: 'Mano de apertura',
}

/** "¿Hay Foto?" → "hay foto". */
export const normalizeHeader = (value: unknown): string =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9/ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Columna de cada dato según los encabezados. "Precio con DVH" y "Precio efectivo" se
 * resuelven antes que "Precio lista", y "¿Hay foto?" antes que "Foto", para no confundirlas.
 */
export function mapColumns(headers: unknown[]): Partial<Record<ColumnKey, number>> {
  const norm = headers.map(normalizeHeader)
  const taken = new Set<number>()
  const out: Partial<Record<ColumnKey, number>> = {}
  // Orden: de lo más específico a lo más general.
  const order: ColumnKey[] = [
    'subcategory',
    'dvhPrice',
    'cashPrice',
    'price',
    'hasPhoto',
    'photo',
    'related',
    'handing',
    'code',
    'category',
    'name',
    'variant',
    'availability',
    'mosquitero',
    'reja',
    'description',
  ]
  for (const key of order) {
    const idx = norm.findIndex(
      (h, i) => !taken.has(i) && h !== '' && COLUMNS[key].some((alias) => h.startsWith(alias)),
    )
    if (idx >= 0) {
      out[key] = idx
      taken.add(idx)
    }
  }
  return out
}

/** Texto de una celda (fórmulas → resultado, texto enriquecido → texto plano). */
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>
    if ('result' in v) return cellText(v.result)
    if (Array.isArray(v.richText))
      return (v.richText as { text?: string }[])
        .map((r) => r.text ?? '')
        .join('')
        .trim()
    if ('text' in v) return cellText(v.text)
    if ('error' in v) return ''
  }
  return ''
}

/**
 * Número de una celda: acepta números de Excel y textos como "$ 80.409", "80409,50" o
 * "80,409.50". Devuelve null si está vacía o no es un precio ("A definir").
 */
export function cellNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (value && typeof value === 'object' && 'result' in (value as object))
    return cellNumber((value as { result: unknown }).result)
  const text = cellText(value).replace(/[$\s]/g, '')
  if (!text || !/\d/.test(text) || /[a-z]/i.test(text)) return null
  let t = text
  const lastComma = t.lastIndexOf(',')
  const lastDot = t.lastIndexOf('.')
  if (lastComma > lastDot) t = t.replace(/\./g, '').replace(',', '.')
  else if (lastDot > lastComma && lastComma >= 0) t = t.replace(/,/g, '')
  else if (lastDot >= 0 && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

const positive = (n: number | null) => (n !== null && n > 0 ? Math.round(n) : null)

export function parseAvailability(value: string): ImportAvailability | null {
  const v = normalizeHeader(value)
  if (!v) return null
  if (v.startsWith('stock') || v.includes('inmediat') || v === 'disponible') return 'in_stock'
  if (v.includes('pedido') || v.includes('fabrica')) return 'made_to_order'
  return null
}

export type SheetIssue = { row?: number; code?: string; message: string }

export type ParsedSheet = {
  name: string
  rows: ImportRow[]
  /** Filas que no se pueden importar (sin código, sin nombre…). */
  issues: SheetIssue[]
  missingColumns: ColumnKey[]
  columns: Partial<Record<ColumnKey, number>>
}

/**
 * Convierte las filas de una hoja (primera fila = encabezados) en productos.
 * `values[r][c]` son los valores de las celdas tal como los entrega el lector de Excel.
 */
export function parseSheet(name: string, values: unknown[][]): ParsedSheet {
  const headerIndex = values.findIndex((r) => r?.some((v) => cellText(v) !== ''))
  const headers = headerIndex >= 0 ? values[headerIndex] : []
  const columns = mapColumns(headers)
  const missingColumns = REQUIRED_COLUMNS.filter((k) => columns[k] === undefined)
  const rows: ImportRow[] = []
  const issues: SheetIssue[] = []
  if (missingColumns.length) return { name, rows, issues, missingColumns, columns }

  const get = (r: unknown[], key: ColumnKey) =>
    columns[key] === undefined ? undefined : r[columns[key]!]
  const text = (r: unknown[], key: ColumnKey) => cellText(get(r, key)) || null
  const seen = new Map<string, number>()

  for (let i = headerIndex + 1; i < values.length; i++) {
    const r = values[i] ?? []
    if (!r.some((v) => cellText(v) !== '')) continue
    const rowNumber = i + 1
    const code = text(r, 'code')?.replace(/\s+/g, '') ?? ''
    const productName = text(r, 'name')?.replace(/\s+/g, ' ') ?? ''
    if (!code) {
      issues.push({ row: rowNumber, message: `Fila ${rowNumber}: falta el código, no se importa.` })
      continue
    }
    if (!productName) {
      issues.push({ row: rowNumber, code, message: `${code}: falta el nombre del producto.` })
      continue
    }
    const key = code.toUpperCase()
    if (seen.has(key)) {
      issues.push({
        row: rowNumber,
        code,
        message: `${code}: el código está repetido (filas ${seen.get(key)} y ${rowNumber}); se usa la primera.`,
      })
      continue
    }
    seen.set(key, rowNumber)
    const category = text(r, 'category') ?? ''
    if (!category) {
      issues.push({ row: rowNumber, code, message: `${code}: falta la categoría.` })
      continue
    }
    const hasPhotoText = normalizeHeader(text(r, 'hasPhoto') ?? '')
    rows.push({
      row: rowNumber,
      code,
      category,
      subcategory: text(r, 'subcategory'),
      name: productName,
      variant: text(r, 'variant'),
      availability: parseAvailability(text(r, 'availability') ?? ''),
      price: positive(cellNumber(get(r, 'price'))),
      cashPrice: positive(cellNumber(get(r, 'cashPrice'))),
      mosquitero: positive(cellNumber(get(r, 'mosquitero'))),
      reja: positive(cellNumber(get(r, 'reja'))),
      dvhPrice: positive(cellNumber(get(r, 'dvhPrice'))),
      photo: text(r, 'photo'),
      hasPhoto: !(hasPhotoText === 'no' || hasPhotoText.startsWith('no ')),
      description: text(r, 'description'),
      related: text(r, 'related'),
      handing: text(r, 'handing'),
    })
  }
  return { name, rows: groupSizes(rows, issues), missingColumns, columns, issues }
}

/** "0,80 x 2,00", "0,8 x 2 m" u "Hoja 0,755 x 2,02" (con una palabra adelante). */
const SIZE = /^\s*([a-zñáéíóú]+\s+)?(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*m?\s*$/i
const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** "0,8 x 2" → "0,80 x 2,00" (mismo formato que los nombres; 0,755 queda igual). */
const twoDecimals = (n: string) => {
  const [int, dec = ''] = n.replace('.', ',').split(',')
  return `${int},${dec.padEnd(2, '0')}`
}

/**
 * Junta en un producto las filas con el mismo nombre (y categoría) que traen la medida en la
 * columna "Variante" (ej: "Puerta modelo 103" en 0,70, 0,80 y 0,90). El producto toma el
 * código, la foto, la descripción y los afines de la primera fila; cada fila es una medida
 * con su código y su precio. Las demás filas quedan como están.
 */
export function groupSizes(rows: ImportRow[], issues: SheetIssue[] = []): ImportRow[] {
  const out: ImportRow[] = []
  const groups = new Map<string, ImportRow>()
  for (const r of rows) {
    const m = r.variant?.match(SIZE)
    if (!m) {
      out.push(r)
      continue
    }
    const size: ImportSize = {
      row: r.row,
      code: r.code,
      measure: `${m[1] ? `${m[1].trim()[0].toUpperCase()}${m[1].trim().slice(1).toLowerCase()} ` : ''}${twoDecimals(m[2])} x ${twoDecimals(m[3])}`,
      price: r.price,
      cashPrice: r.cashPrice,
      availability: r.availability,
    }
    const key = `${fold(r.category)}|${fold(r.name)}`
    const g = groups.get(key)
    if (!g) {
      const product: ImportRow = { ...r, variant: null, sizes: [size] }
      groups.set(key, product)
      out.push(product)
      continue
    }
    if (g.sizes!.some((s) => s.measure === size.measure)) {
      issues.push({
        row: r.row,
        code: r.code,
        message: `${r.code}: "${r.name}" ya tiene la medida ${size.measure} (fila ${g.sizes!.find((s) => s.measure === size.measure)!.row}); se usa la primera.`,
      })
      continue
    }
    g.sizes!.push(size)
    // Lo que falte en la primera fila se toma de las siguientes.
    g.photo ??= r.photo
    g.description ??= r.description
    g.related ??= r.related
    g.handing ??= r.handing
    g.mosquitero ??= r.mosquitero
    g.reja ??= r.reja
    if (g.price === null && r.price !== null) {
      g.price = r.price
      g.cashPrice = r.cashPrice
    }
  }
  return out
}

/** Todos los códigos de una fila (el del producto y los de cada medida). */
export const rowCodes = (r: ImportRow): string[] => [
  ...new Set([r.code, ...(r.sizes ?? []).map((s) => s.code)]),
]

/** La hoja a importar: la que tiene las columnas obligatorias y más productos. */
export function pickSheet(sheets: ParsedSheet[], preferred?: string): ParsedSheet | null {
  const valid = sheets.filter((s) => s.missingColumns.length === 0 && s.rows.length > 0)
  if (preferred) {
    const chosen = valid.find((s) => s.name === preferred)
    if (chosen) return chosen
  }
  return valid.sort((a, b) => b.rows.length - a.rows.length)[0] ?? null
}
