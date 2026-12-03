import { describe, expect, it } from 'vitest'

import { collectionRevalidationTags, isDraftOnlyChange } from '@/hooks/revalidate'

describe('revalidación del caché', () => {
  it('un cambio en un producto invalida también el menú, el footer, la home y las páginas', () => {
    const tags = collectionRevalidationTags('products', ['product-lines'])
    expect(tags).toEqual(
      expect.arrayContaining([
        'collection:products',
        'collection:product-lines',
        'collection:pages',
        'global:header',
        'global:footer',
        'global:homepage',
        'global:archive-pages',
        'global:forms-settings',
        'sitemap',
      ]),
    )
    expect(new Set(tags).size).toBe(tags.length)
  })

  it('las líneas invalidan el asesor; las promociones no tocan el menú', () => {
    expect(collectionRevalidationTags('product-lines')).toContain('global:advisor')
    expect(collectionRevalidationTags('promotions')).not.toContain('global:header')
  })

  it('solo se saltea el autoguardado de borradores que no cambian lo publicado', () => {
    expect(isDraftOnlyChange({ _status: 'draft' }, { _status: 'draft' })).toBe(true)
    expect(isDraftOnlyChange({ _status: 'draft' }, undefined)).toBe(true)
    // Despublicar o el primer borrador sobre lo publicado: revalida.
    expect(isDraftOnlyChange({ _status: 'draft' }, { _status: 'published' })).toBe(false)
    expect(isDraftOnlyChange({ _status: 'published' }, { _status: 'draft' })).toBe(false)
    // Colecciones/globals sin borradores.
    expect(isDraftOnlyChange({}, {})).toBe(false)
  })
})
