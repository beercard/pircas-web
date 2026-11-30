/** Búsqueda de la tienda (módulo puro): sin acentos, por palabras sueltas y con plurales. */

export const normalizeText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** "ventanas" encuentra "ventana", "corredizas" encuentra "corrediza". */
const stem = (w: string) => (w.length > 4 ? w.replace(/(es|s)$/, '') : w)

export function matchesSearch(query: string, fields: (string | null | undefined)[]): boolean {
  const words = normalizeText(query).split(' ').filter(Boolean).map(stem)
  if (!words.length) return true
  const text = normalizeText(fields.filter(Boolean).join(' '))
  return words.every((w) => text.includes(w))
}
