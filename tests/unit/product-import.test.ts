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
    expect(p.shortDescription).toBe('')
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

describe('planilla de productos: un producto por modelo, el ancho como variante', () => {
  const H = [...HEADERS, 'Mano de apertura']
  const door = (
    code: string,
    name: string,
    variant: string | null,
    avail: string,
    price: number,
  ) => {
    const r: unknown[] = new Array(H.length).fill(null)
    r[0] = code
    r[1] = 'Puertas exteriores'
    r[2] = 'Con vidrio'
    r[3] = name
    r[4] = variant
    r[6] = avail
    r[7] = price
    r[8] = Math.round(price * 0.9)
    r[12] = 'puerta-103'
    r[H.length - 1] = variant ? 'Derecha / Izquierda' : null
    return r
  }
  const sheet = parseSheet('Productos', [
    H,
    door('PE103-70', 'Puerta modelo 103', '0,70 x 2,00', 'Stock', 240917),
    door('PE103-80', 'Puerta modelo 103', '0,80 x 2,00', 'Stock', 254813),
    door('PE103-90', 'Puerta modelo 103', '0,90 x 2,00', 'A pedido', 268795),
    door('PE103-120', 'Puerta 1,20 x 2,00 modelo 103 hoja y media', null, 'A pedido', 395434),
    door('PIC-60', 'Puerta placa cedrillo', '0,6 x 2,05', 'A pedido', 126855),
    door('PIC-60B', 'Puerta placa cedrillo', '0,60 x 2,05', 'A pedido', 1),
  ])

  it('junta las filas con el mismo nombre; la hoja y media queda aparte', () => {
    expect(sheet.missingColumns).toEqual([])
    expect(sheet.rows.map((r) => [r.code, r.sizes?.length ?? 0])).toEqual([
      ['PE103-70', 3],
      ['PE103-120', 0],
      ['PIC-60', 1],
    ])
    // Medida repetida en el mismo producto: aviso y se usa la primera.
    expect(sheet.issues.some((i) => i.code === 'PIC-60B')).toBe(true)
  })

  it('cada ancho es una medida con su precio y disponibilidad; mano de apertura sin precio', () => {
    const p = buildProduct(sheet.rows[0])
    expect(p.name).toBe('Puerta modelo 103')
    expect(p.warnings).toEqual([])
    expect(p.shop.measure).toBeNull()
    expect(p.shop.price).toBe(240917)
    expect(p.shop.transferDiscount).toBe(10)
    expect(p.shop.availability).toBe('in_stock')
    expect(p.shop.variants.map((v) => [v.measure, v.price, v.availability])).toEqual([
      ['0,70 × 2,00 m', 240917, 'in_stock'],
      ['0,80 × 2,00 m', 254813, 'in_stock'],
      ['0,90 × 2,00 m', 268795, 'made_to_order'],
    ])
    expect(p.shop.choices).toEqual([
      { label: 'Mano de apertura', values: ['Derecha', 'Izquierda'] },
    ])
  })

  it('la medida se normaliza a dos decimales', () => {
    expect(buildProduct(sheet.rows[2]).shop.variants[0].measure).toBe('0,60 × 2,05 m')
  })

  it('la hoja y media sigue con la medida en el nombre', () => {
    const p = buildProduct(sheet.rows[1])
    expect(p.shop.measure).toBe('1,20 × 2,00 m')
    expect(p.shop.variants).toEqual([])
    expect(p.shop.choices).toEqual([])
  })
})

describe('planilla de productos: medidas con texto (9/12/2026)', () => {
  const H = [...HEADERS, 'Mano de apertura']
  const row = (
    code: string,
    cat: string,
    name: string,
    variant: string | null,
    price: number | null,
  ) => {
    const r: unknown[] = new Array(H.length).fill(null)
    r[0] = code
    r[1] = cat
    r[3] = name
    r[4] = variant
    r[6] = 'A pedido'
    r[7] = price
    return r
  }
  const sheet = parseSheet('Productos', [
    H,
    row(
      'PIK-76',
      'Puertas interiores',
      'Puerta placa colgante melamina',
      'Hoja 0,755 x 2,02',
      259551,
    ),
    row(
      'PIK-86',
      'Puertas interiores',
      'Puerta placa colgante melamina',
      'Hoja 0,855 x 2,02',
      260713,
    ),
    row(
      'MAM-LIN',
      'Mamparas',
      'Mampara lineal a medida',
      'Ancho de 1,10 a 1,70 x 1,86 de alto',
      520000,
    ),
    row('MAM-BOX', 'Mamparas', 'Mampara en L o box a medida', 'A medida', null),
  ])

  it('"Hoja 0,755 x 2,02" es una medida del mismo producto', () => {
    expect(sheet.rows.map((r) => r.code)).toEqual(['PIK-76', 'MAM-LIN', 'MAM-BOX'])
    const p = buildProduct(sheet.rows[0])
    expect(p.shop.variants.map((v) => v.measure)).toEqual([
      'Hoja 0,755 × 2,02 m',
      'Hoja 0,855 × 2,02 m',
    ])
  })

  it('mamparas: el texto de la variante se muestra como medida', () => {
    const p = buildProduct(sheet.rows[1])
    expect(p.shop.measure).toBe('Ancho de 1,10 a 1,70 x 1,86 de alto')
    expect(p.sellable).toBe(true)
    expect(p.warnings).toEqual([])
    expect(buildProduct(sheet.rows[2]).shop.measure).toBe('A medida')
  })
})
