import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'

import { buildProduct, cashDiscount, measureFromName, shortFrom } from '@/lib/shop/import/build'
import { readWorkbook } from '@/lib/shop/import/endpoint'
import { cellNumber, mapColumns, parseSheet, pickSheet } from '@/lib/shop/import/parse'
import { resolveRelated, type RelatedCandidate } from '@/lib/shop/import/related'

/** Encabezados tal como vienen en "Carga de productos ecommerce Pircas". */
const HEADERS = [
  'Código',
  'Categoría',
  'Subcategoría',
  'Producto',
  'Variante',
  'Figura (proporción)',
  'Disponibilidad',
  'Precio lista (3 cuotas)',
  'Precio efectivo (10% menos)',
  'Mosquitero',
  'Reja 3/8"',
  'Precio con DVH',
  'Foto (nombre de archivo)',
  '¿Hay foto?',
  'Grupo de descripción',
  'Notas',
  'Descripción completa (técnica + uso + accesorios)',
  'Productos afines',
  'Uso según medida',
]

const DESC =
  'Ventana corrediza de dos hojas, línea económica. Perfilería de aluminio blanco.\n\nUso habitual: dormitorio.\n\nAdmite mosquitero y reja.'

const ROWS: unknown[][] = [
  [
    'VC-100x100-B',
    'Ventanas',
    'Corredizas',
    'Ventana corrediza 1,00 x 1,00',
    'Blanca',
    '▒',
    'Stock',
    103145,
    92831,
    37660,
    60136,
    null,
    'ventana-corrediza-blanca',
    null,
    'G01',
    null,
    DESC,
    'Mosquitero y reja de la misma medida; ventana con celosía; ventiluz o aireador para el baño',
    'x',
  ],
  [
    'VCC-100x100',
    'Ventanas',
    'Corredizas',
    'Ventana con celosía 1,00 x 1,00',
    null,
    '▒',
    'A pedido',
    312654,
    281389,
    37660,
    null,
    null,
    'ventana-celosia',
    null,
    'G02',
    null,
    'Ventana con celosía, línea reforzada.',
    'Ventana corrediza económica de la misma medida; mosquitero',
    'x',
  ],
  [
    'VM-100x60',
    'Ventanas',
    'Modena',
    'Ventana corrediza Modena 1,00 x 0,60',
    'Vidrio simple / DVH',
    '▒',
    'A pedido',
    212874,
    191587,
    40851,
    null,
    240492,
    'ventana-modena',
    null,
    'G06',
    null,
    'Ventana corrediza de dos hojas, línea Modena.',
    'Puerta balcón Modena; puertas Modena',
    'x',
  ],
  [
    'AIR-40x26',
    'Ventiluz y aireadores',
    'Aireadores',
    'Aireador 0,40 x 0,26',
    null,
    '▒',
    'Stock',
    44932,
    40439,
    null,
    null,
    null,
    'aireador',
    null,
    'G07',
    null,
    'Aireador de línea económica.',
    'Ventiluz corredizo; raja',
    'x',
  ],
  [
    'VL-60x40',
    'Ventiluz y aireadores',
    'Ventiluz',
    'Ventiluz corredizo 0,60 x 0,40',
    null,
    '▒',
    'Stock',
    49302,
    44372,
    17824,
    25119,
    null,
    'ventiluz',
    null,
    'G08',
    null,
    'Ventiluz corredizo.',
    'Aireador; reja y mosquitero de la misma medida',
    'x',
  ],
  [
    'PE210-80',
    'Puertas exteriores',
    'Con postigo',
    'Puerta 0,80 x 2,05 modelo 210 con postigo',
    'Derecha / Izquierda',
    '▒',
    'A pedido',
    518190,
    466371,
    null,
    null,
    null,
    'puerta-210-postigo',
    null,
    'G',
    null,
    null,
    'Portón que hace juego; puerta mosquitera; puertas serie 300',
    'x',
  ],
  [
    'POR210',
    'Portones',
    'Con postigo',
    'Portón 2,40 x 2,05 modelo 210 con postigo',
    null,
    '▒',
    'A pedido',
    1480584,
    1332526,
    null,
    null,
    null,
    null,
    'No',
    'G',
    null,
    null,
    'Puerta del mismo modelo',
    'x',
  ],
  [
    'MAM-LIN',
    'Mamparas',
    null,
    'Mampara lineal',
    'A definir',
    '▒',
    'A definir',
    'A definir',
    null,
    null,
    null,
    null,
    'mampara-lineal',
    null,
    'G',
    null,
    null,
    'Mampara en L o box',
    'x',
  ],
]

describe('planilla de productos: lectura', () => {
  it('reconoce las columnas por el título, sin confundir parecidas', () => {
    const cols = mapColumns(HEADERS)
    expect(cols.code).toBe(0)
    expect(cols.category).toBe(1)
    expect(cols.subcategory).toBe(2)
    expect(cols.price).toBe(7)
    expect(cols.cashPrice).toBe(8)
    expect(cols.dvhPrice).toBe(11)
    expect(cols.photo).toBe(12)
    expect(cols.hasPhoto).toBe(13)
    expect(cols.description).toBe(16)
    expect(cols.related).toBe(17)
  })

  it('las columnas se pueden reordenar', () => {
    const cols = mapColumns(['Producto', 'Precio lista', 'Código', 'Categoría'])
    expect(cols).toMatchObject({ name: 0, price: 1, code: 2, category: 3 })
  })

  it('lee precios en número o texto, y "A definir" queda sin precio', () => {
    expect(cellNumber(80409)).toBe(80409)
    expect(cellNumber('$ 80.409')).toBe(80409)
    expect(cellNumber('80.409,50')).toBe(80409.5)
    expect(cellNumber({ formula: 'H2*0.9', result: 72368 })).toBe(72368)
    expect(cellNumber('A definir')).toBeNull()
    expect(cellNumber(null)).toBeNull()
  })

  it('convierte las filas y avisa los problemas', () => {
    const sheet = parseSheet('Productos', [
      HEADERS,
      ...ROWS,
      [null, 'Ventanas', null, 'Sin código', null],
      ['VC-100x100-B', 'Ventanas', null, 'Repetido', null, null, null, 1],
    ])
    expect(sheet.missingColumns).toEqual([])
    expect(sheet.rows).toHaveLength(ROWS.length)
    expect(sheet.issues.map((i) => i.message).join(' ')).toMatch(/falta el código/)
    expect(sheet.issues.map((i) => i.message).join(' ')).toMatch(/repetido/)
    const vc = sheet.rows[0]
    expect(vc).toMatchObject({
      code: 'VC-100x100-B',
      subcategory: 'Corredizas',
      availability: 'in_stock',
      price: 103145,
      cashPrice: 92831,
      mosquitero: 37660,
      reja: 60136,
      photo: 'ventana-corrediza-blanca',
      hasPhoto: true,
    })
    expect(sheet.rows.find((r) => r.code === 'POR210')?.hasPhoto).toBe(false)
    expect(sheet.rows.find((r) => r.code === 'MAM-LIN')?.price).toBeNull()
  })

  it('elige la hoja con las columnas y más productos', () => {
    const full = parseSheet('Productos', [HEADERS, ...ROWS])
    const part = parseSheet('Importacion ventanas', [HEADERS, ...ROWS.slice(0, 2)])
    const other = parseSheet('Notas', [['Algo'], ['x']])
    expect(pickSheet([part, other, full])?.name).toBe('Productos')
    expect(pickSheet([part, other, full], 'Importacion ventanas')?.name).toBe(
      'Importacion ventanas',
    )
  })

  it('lee un .xlsx real (con fórmulas)', async () => {
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Productos')
    ws.addRow(HEADERS)
    ws.addRow(ROWS[0])
    ws.getCell('I2').value = { formula: 'ROUND(H2*0.9,0)', result: 92831 }
    const buffer = Buffer.from(await wb.xlsx.writeBuffer())
    const [sheet] = await readWorkbook(buffer)
    expect(sheet.rows[0]).toMatchObject({ code: 'VC-100x100-B', cashPrice: 92831, price: 103145 })
    expect(sheet.rows[0].description).toContain('Uso habitual')
  })
})

describe('planilla de productos: datos de la tienda', () => {
  const rows = parseSheet('Productos', [HEADERS, ...ROWS]).rows
  const byCode = (code: string) => rows.find((r) => r.code === code)!

  it('medida desde el nombre', () => {
    expect(measureFromName('Ventana corrediza 1,00 x 0,60')).toBe('1,00 × 0,60 m')
    expect(measureFromName('Puerta placa colgante melamina, hoja 0,755 x 2,02')).toBe(
      '0,755 × 2,02 m',
    )
    expect(measureFromName('Puerta mosquitera')).toBeNull()
  })

  it('precio en efectivo como % de descuento', () => {
    expect(cashDiscount(80409, 72368)).toBe(10)
    expect(cashDiscount(100, null)).toBeNull()
    expect(cashDiscount(100, 120)).toBeNull()
  })

  it('ventana corrediza: blanca, mosquitero y reja con precio, 10 % en efectivo', () => {
    const p = buildProduct(byCode('VC-100x100-B'))
    expect(p.shop).toMatchObject({
      enabled: true,
      price: 103145,
      sku: 'VC-100x100-B',
      measure: '1,00 × 1,00 m',
      colors: ['blanco'],
      variants: [],
      accessories: [
        { kind: 'mosquitero', price: 37660 },
        { kind: 'reja', price: 60136 },
      ],
      transferDiscount: 10,
      availability: 'in_stock',
    })
    expect(p.paragraphs).toHaveLength(3)
    expect(p.line).toBe('herrero-economica')
    expect(p.shortDescription).toBe('Ventana corrediza de dos hojas, línea económica.')
  })

  it('Modena: vidrio simple / DVH con el precio de la columna DVH', () => {
    const p = buildProduct(byCode('VM-100x60'))
    expect(p.shop.optionLabel).toBe('Vidrio')
    expect(p.shop.variants.map((v) => [v.option, v.price])).toEqual([
      ['Vidrio simple', 212874],
      ['DVH', 240492],
    ])
    expect(p.shop.accessories).toEqual([{ kind: 'mosquitero', price: 40851 }])
    expect(p.line).toBe('modena')
  })

  it('puerta: mano de apertura; sin color', () => {
    const p = buildProduct(byCode('PE210-80'))
    expect(p.shop.choices).toEqual([
      { label: 'Mano de apertura', values: ['Derecha', 'Izquierda'] },
    ])
    expect(p.shop.colors).toEqual([])
    expect(p.shortDescription).toBe('Puerta 0,80 x 2,05 modelo 210 con postigo.')
  })

  it('sin precio: se carga pero no se vende', () => {
    const p = buildProduct(byCode('MAM-LIN'))
    expect(p.sellable).toBe(false)
    expect(p.shop.enabled).toBe(false)
  })

  it('descripción corta: corta en la primera oración', () => {
    expect(shortFrom('X', ['Primera oración. Segunda.'])).toBe('Primera oración.')
  })
})

describe('planilla de productos: productos afines', () => {
  const rows = parseSheet('Productos', [HEADERS, ...ROWS]).rows
  const candidates: RelatedCandidate[] = rows.map((r) => ({
    code: r.code,
    name: r.name,
    category: r.category,
    subcategory: r.subcategory,
    summary: buildProduct(r).paragraphs[0],
  }))
  const related = (code: string) =>
    resolveRelated(
      candidates.find((c) => c.code === code)!,
      rows.find((r) => r.code === code)!.related,
      candidates,
    )

  it('ignora mosquitero y reja (son opcionales) y encuentra el resto', () => {
    expect(related('VC-100x100-B')).toEqual(['VCC-100x100', 'VL-60x40', 'AIR-40x26'])
  })

  it('"de la misma medida" elige la misma medida', () => {
    expect(related('VCC-100x100')).toEqual(['VC-100x100-B'])
  })

  it('"aireador" busca por nombre antes que por categoría', () => {
    expect(related('VL-60x40')).toEqual(['AIR-40x26'])
  })

  it('portón que hace juego / puerta del mismo modelo', () => {
    expect(related('PE210-80')).toContain('POR210')
    expect(related('POR210')).toEqual(['PE210-80'])
  })

  it('nunca se incluye a sí mismo', () => {
    for (const c of candidates) expect(related(c.code)).not.toContain(c.code)
  })
})
