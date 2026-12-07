/**
 * "Productos afines" de la planilla → productos reales para "También te puede interesar".
 * La columna es texto libre ("Mosquitero y reja de la misma medida; ventana con celosía;
 * ventiluz o aireador para el baño"), así que cada frase se busca entre los productos por
 * sus palabras, y entre los que coinciden se elige el de medida más parecida.
 * Mosquiteros y rejas ya no son productos (son opcionales de cada abertura): se ignoran.
 */
import { measureNumbers } from './build'

export type RelatedCandidate = {
  code: string
  name: string
  /** Categoría y subcategoría (ej: "Puertas exteriores", "Con postigo"). */
  category: string
  subcategory: string | null
  /** Primer párrafo de la descripción (dice la línea: "línea económica"…). */
  summary?: string
}

const STOP = new Set([
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'para',
  'que',
  'y',
  'a',
  'en',
  'un',
  'una',
  'al',
  'misma',
  'mismo',
  'medida',
  'bano',
  'estandar',
  'hace',
  'juego',
  'modelo',
  'tipo',
])

/** Palabras que en la planilla nombran otra cosa que en el catálogo. */
const SYNONYMS: Record<string, string> = { calle: 'exteriores', ciego: 'ciega' }

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Singular aproximado: "ventanas" → "ventana", "portones" → "porton", "corredizas" → "corrediza". */
const stem = (w: string) => {
  const s = SYNONYMS[w] ?? w
  if (s.length > 4 && s.endsWith('es') && !s.endsWith('ces')) return s.slice(0, -2)
  if (s.length > 3 && s.endsWith('s')) return s.slice(0, -1)
  return s
}

const words = (s: string) =>
  fold(s)
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    // Números: solo los de modelo (3 cifras); las medidas no cuentan.
    .filter((w) => w && !STOP.has(w) && (!/^\d/.test(w) || /^\d{3}$/.test(w)))
    .map(stem)

const model = (s: string) => fold(s).match(/modelo (\d{3})/)?.[1] ?? null

const family = (name: string) =>
  fold(name)
    .replace(/\d+(?:,\d+)?\s*x\s*\d+(?:,\d+)?/g, '')
    .replace(/\b(hoja y media|doble)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const distance = (a: string, b: string) => {
  const ma = measureNumbers(a)
  const mb = measureNumbers(b)
  if (!ma || !mb) return 10
  return Math.abs(ma.w - mb.w) + Math.abs(ma.h - mb.h)
}

/** ¿La frase habla de un opcional (mosquitero o reja de ventana) y no de un producto? */
const isAccessory = (phrase: string) => {
  const f = fold(phrase)
  if (/puerta mosquitera/.test(f)) return false
  return /^(mosquitero|reja)/.test(f) || /^mosquiteros de ventana/.test(f)
}

/**
 * Productos para una fila. Devuelve códigos (sin el propio), de a lo sumo `limit`.
 */
export function resolveRelated(
  source: RelatedCandidate,
  text: string | null,
  candidates: RelatedCandidate[],
  limit = 6,
): string[] {
  if (!text?.trim()) return []
  const others = candidates.filter((c) => c.code !== source.code)
  const haystack = new Map(
    others.map((c) => [
      c.code,
      new Set(words(`${c.name} ${c.category} ${c.subcategory ?? ''} ${c.summary ?? ''}`)),
    ]),
  )
  const out: string[] = []
  const push = (codes: string[], n: number) => {
    for (const code of codes) {
      if (out.length >= limit || n <= 0) return
      if (!out.includes(code)) {
        out.push(code)
        n--
      }
    }
  }
  // Más cerca primero; y no se mezcla Modena con Herrero salvo que la frase lo pida.
  const modena = (n: string) => /\bmodena\b/.test(fold(n))
  const cost = (c: RelatedCandidate) =>
    distance(source.name, c.name) + (modena(c.name) !== modena(source.name) ? 5 : 0)
  const byDistance = (list: RelatedCandidate[]) => [...list].sort((a, b) => cost(a) - cost(b))
  const nameWords = new Map(others.map((c) => [c.code, new Set(words(c.name))]))

  const phrases = text
    .split(/[;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean)

  for (const phrase of phrases) {
    if (isAccessory(phrase)) continue
    const f = fold(phrase)

    // "Puerta del mismo modelo": las otras medidas del mismo producto.
    if (/mismo modelo/.test(f)) {
      const m = model(source.name)
      const kind = words(f)[0] // "puerta"
      const blind = /\bciega?\b|\bciego\b/.test(fold(source.name))
      // Portón → puertas del mismo modelo (o la ciega). Si no, las otras medidas del producto.
      let match = others.filter(
        (c) =>
          kind &&
          fold(c.name).startsWith(kind) &&
          (m ? model(c.name) === m : blind && /\bciega?\b/.test(fold(c.name)) && !model(c.name)),
      )
      if (!match.length) {
        const fam = family(source.name)
        match = others.filter((c) => family(c.name) === fam)
      }
      push(
        byDistance(match).map((c) => c.code),
        2,
      )
      continue
    }

    // "Portón que hace juego": el portón del mismo modelo (o el ciego para puertas ciegas).
    if (/hace juego/.test(f)) {
      const m = model(source.name)
      const blind = /\bciega?\b|\bciego\b/.test(fold(source.name))
      const match = others.filter(
        (c) =>
          /^porton/.test(fold(c.name)) &&
          (m ? model(c.name) === m : blind && /\bciego\b/.test(fold(c.name))),
      )
      push(
        match.map((c) => c.code),
        1,
      )
      continue
    }

    // "Puertas serie 300", "Puertas serie 200 con postigo", "Puertas serie 700".
    const serie = f.match(/serie (\d)00/)
    if (serie) {
      const extra = words(f.replace(/.*serie \d00/, ''))
      const match = others.filter((c) => {
        const m = model(c.name)
        if (!m || m[0] !== serie[1] || /^porton/.test(fold(c.name))) return false
        const hs = haystack.get(c.code)!
        return extra.every((w) => hs.has(w))
      })
      push(
        byDistance(match).map((c) => c.code),
        2,
      )
      continue
    }

    // "ventiluz o aireador": alternativas.
    const sameMeasure = /misma medida/.test(f)
    // Primero la frase entera ("Mampara en L o box" es un nombre); si no aparece nada,
    // cada alternativa por separado ("ventiluz o aireador").
    const whole = words(f)
    const alternatives = others.some((c) => whole.every((w) => haystack.get(c.code)!.has(w)))
      ? [f]
      : f.split(/\s+o\s+/)
    for (const alt of alternatives) {
      const need = words(alt)
      if (!need.length) continue
      // Primero por el nombre ("aireador" → los aireadores, no los ventiluz de la categoría
      // "Ventiluz y aireadores"); si no hay, por categoría y descripción.
      let match = others.filter((c) => need.every((w) => nameWords.get(c.code)!.has(w)))
      if (!match.length)
        match = others.filter((c) => {
          const hs = haystack.get(c.code)!
          return need.every((w) => hs.has(w))
        })
      if (sameMeasure) {
        const exact = match.filter((c) => distance(source.name, c.name) === 0)
        if (exact.length) match = exact
      }
      push(
        byDistance(match).map((c) => c.code),
        1,
      )
    }
  }
  return out
}
