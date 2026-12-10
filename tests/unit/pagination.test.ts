import { describe, expect, it } from 'vitest'

import { pageItems } from '@/components/shop/Pagination'

describe('paginación de la tienda', () => {
  it('pocas páginas: todas', () => {
    expect(pageItems(1, 6)).toEqual([1, 2, 3, 4, 5, 6])
  })
  it('muchas páginas: primera, vecinas y última con saltos', () => {
    expect(pageItems(1, 12)).toEqual([1, 2, 3, 4, '…', 12])
    expect(pageItems(6, 12)).toEqual([1, '…', 5, 6, 7, '…', 12])
    expect(pageItems(3, 6)).toEqual([1, 2, 3, 4, 5, 6])
    expect(pageItems(12, 12)).toEqual([1, '…', 9, 10, 11, 12])
  })
})
