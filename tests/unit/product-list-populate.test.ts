import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/data/client', () => ({ cachedQuery: vi.fn(), readOptions: vi.fn() }))

import { PRODUCT_LIST_POPULATE } from '@/lib/data/catalog'

describe('lectura liviana del listado de productos', () => {
  it('pide todo lo que hace falta para armar la dirección de cada foto', () => {
    // Las fotos nuevas viven en una subcarpeta de Blob (_objectKey): sin ella dan 404.
    expect(PRODUCT_LIST_POPULATE.media).toMatchObject({
      filename: true,
      prefix: true,
      _objectKey: true,
      url: true,
    })
  })
})
