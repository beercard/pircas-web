/**
 * De una fila de la planilla a los datos de la tienda (módulo puro, testeable).
 * Reglas de las indicaciones del 7/12/2026:
 *   - Un producto por medida; la medida va en el nombre ("Ventana corrediza 1,00 x 1,00").
 *   - Variante: mano de apertura (Derecha / Izquierda), "Blanca" (único color) o
 *     "Vidrio simple / DVH" (Modena: el DVH cambia el precio al de la columna L).
 *   - Mosquitero y reja: opcionales con precio (casillas en la ficha). Vacío = no se ofrece.
 *   - Precio de lista = 3 cuotas; precio en efectivo = % de descuento del producto.
 * Ajuste del 8/12/2026 (puertas exteriores y placas de una hoja): un producto por modelo, con
 * el ancho como variante. Las filas con el mismo nombre y la medida en "Variante" llegan
 * juntas (`row.sizes`): cada una es una medida con su precio y su disponibilidad. La mano de
 * apertura va en la columna "Mano de apertura".
 */
import type { ImportRow } from './parse'

export type BuiltShop = {
  enabled: boolean
  price: number | null
  salePrice: null
  sku: string
  measure: string | null
  colors: ('blanco' | 'negro')[]
  variants: {
    measure: string
    option: string | null
    price: number
    salePrice: null
    soldOut: false
    availability: 'in_stock' | 'made_to_order' | null
  }[]
  optionLabel: string | null
  choices: { label: string; values: string[] }[]
  accessories: { kind: 'mosquitero' | 'reja'; price: number }[]
  transferDiscount: number | null
  availability: 'in_stock' | 'made_to_order'
}

export type BuiltProduct = {
  code: string
  name: string
  shortDescription: string
  /** Párrafos de la descripción completa (separados por un renglón en blanco). */
  paragraphs: string[]
  /** Línea de aberturas detectada en el texto (para las páginas de cada línea). */
  line: 'herrero-economica' | 'herrero-reforzada' | 'modena' | null
  shop: BuiltShop
  /** Sin precio ("A definir"): se importa pero no se vende hasta tenerlo. */
  sellable: boolean
  warnings: string[]
}

const MEASURE = /(\d+(?:,\d+)?)\s*[x×]\s*(\d+(?:,\d+)?)/i

/** "Puerta 0,80 x 2,05 modelo 210" → "0,80 × 2,05 m". */
export function measureFromName(name: string): string | null {
  const m = name.match(MEASURE)
  return m ? `${m[1]} × ${m[2]} m` : null
}

/** Ancho y alto en metros (para comparar medidas). */
export function measureNumbers(name: string): { w: number; h: number } | null {
  const m = name.match(MEASURE)
  if (!m) return null
  return { w: Number(m[1].replace(',', '.')), h: Number(m[2].replace(',', '.')) }
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** % de descuento en efectivo a partir de los dos precios (ej: 80.409 → 72.368 = 10 %). */
export function cashDiscount(price: number | null, cash: number | null): number | null {
  if (!price || !cash || cash >= price) return null
  const pct = Math.round((1 - cash / price) * 1000) / 10
  return pct > 0 && pct < 90 ? pct : null
}

export function detectLine(text: string): BuiltProduct['line'] {
  const t = norm(text)
  if (/\bmodena\b/.test(t)) return 'modena'
  if (/linea economica|\beconomica\b/.test(t)) return 'herrero-economica'
  if (/linea reforzada|\breforzad[ao]\b/.test(t)) return 'herrero-reforzada'
  return null
}

/** Primera oración útil de la descripción, para tarjetas y buscadores (máx. ~180 caracteres).
 * Sin descripción en la planilla queda vacía: no se inventa texto. */
export function shortFrom(name: string, paragraphs: string[]): string {
  const first = paragraphs[0]?.replace(/\s+/g, ' ').trim()
  if (!first) return ''
  const sentence = first.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? first
  return sentence.length <= 180 ? sentence : `${sentence.slice(0, 177).trimEnd()}…`
}

export function splitParagraphs(text: string | null): string[] {
  if (!text) return []
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
}

export function buildProduct(row: ImportRow): BuiltProduct {
  const warnings: string[] = []
  const sizes = row.sizes ?? []
  const variant = norm(row.variant ?? '')
  // Sin medida en el nombre, un texto de medida en "Variante" se muestra como medida
  // (ej. mamparas: "Ancho de 1,10 a 1,70 x 1,86 de alto", "A medida").
  const describesMeasure =
    !!row.variant &&
    !/derech|izquierd|dvh|vidrio|\bblanc|\bnegr|a definir/.test(variant) &&
    (/\d\s*[x×]\s*\d/.test(variant) || /medida|ancho|alto/.test(variant))
  const measure = sizes.length
    ? null
    : (measureFromName(row.name) ?? (describesMeasure ? row.variant!.trim() : null))
  const handing = norm(row.handing ?? '')
  const paragraphs = splitParagraphs(row.description)

  const choices: BuiltShop['choices'] = []
  const hands = [
    ...(/derech/.test(variant) || /derech/.test(handing) ? ['Derecha'] : []),
    ...(/izquierd/.test(variant) || /izquierd/.test(handing) ? ['Izquierda'] : []),
  ]
  if (hands.length) choices.push({ label: 'Mano de apertura', values: hands })

  const colors: BuiltShop['colors'] = /\bblanc[ao]\b/.test(variant)
    ? ['blanco']
    : /\bnegr[ao]\b/.test(variant)
      ? ['negro']
      : []

  let variants: BuiltShop['variants'] = []
  let optionLabel: string | null = null
  if (variant.includes('dvh') && row.price) {
    if (row.dvhPrice && row.dvhPrice > row.price) {
      const m = measure ?? row.name
      const base = { salePrice: null, soldOut: false, availability: null } as const
      variants = [
        { ...base, measure: m, option: 'Vidrio simple', price: row.price },
        { ...base, measure: m, option: 'DVH', price: row.dvhPrice },
      ]
      optionLabel = 'Vidrio'
    } else {
      warnings.push(
        `${row.code}: dice "DVH" pero falta el "Precio con DVH"; se vende solo con vidrio simple.`,
      )
    }
  }

  // Varias medidas (un producto por modelo): cada una con su precio y disponibilidad.
  let price = row.price
  let cash = row.cashPrice
  let availability = row.availability ?? 'made_to_order'
  if (sizes.length) {
    if (variants.length)
      warnings.push(`${row.code}: tiene varias medidas; el vidrio DVH no se ofrece en este caso.`)
    const priced = sizes.filter((s) => s.price !== null)
    for (const s of sizes)
      if (s.price === null)
        warnings.push(`${s.code}: la medida ${s.measure} no tiene precio, no se ofrece.`)
    variants = priced.map((s) => ({
      // "0,80 x 2,00" → "0,80 × 2,00 m"; "Hoja 0,755 x 2,02" → "Hoja 0,755 × 2,02 m".
      measure: s.measure.replace(/\s*x\s*/, ' × ') + ' m',
      option: null,
      price: s.price!,
      salePrice: null,
      soldOut: false,
      availability: s.availability ?? 'made_to_order',
    }))
    optionLabel = null
    const cheapest = priced.reduce<(typeof priced)[number] | null>(
      (min, s) => (!min || s.price! < min.price! ? s : min),
      null,
    )
    price = cheapest?.price ?? null
    cash = cheapest?.cashPrice ?? null
    // En el listado: "Stock" si alguna medida está en stock (la ficha dice cuál).
    availability = priced.some((s) => s.availability === 'in_stock') ? 'in_stock' : 'made_to_order'
  }

  const accessories: BuiltShop['accessories'] = []
  if (row.mosquitero) accessories.push({ kind: 'mosquitero', price: row.mosquitero })
  if (row.reja) accessories.push({ kind: 'reja', price: row.reja })

  const sellable = price !== null
  if (!sellable) warnings.push(`${row.code}: sin precio, se carga pero no se vende hasta tenerlo.`)
  if (!measure && !sizes.length)
    warnings.push(`${row.code}: el nombre no tiene la medida (ancho x alto).`)

  return {
    code: row.code,
    name: row.name,
    shortDescription: shortFrom(row.name, paragraphs),
    paragraphs,
    line: detectLine(`${row.name} ${paragraphs[0] ?? ''}`),
    sellable,
    warnings,
    shop: {
      enabled: sellable,
      price,
      salePrice: null,
      sku: row.code,
      measure,
      colors,
      variants,
      optionLabel,
      choices,
      accessories,
      transferDiscount: cashDiscount(price, cash),
      availability,
    },
  }
}
