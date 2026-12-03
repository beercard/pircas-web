import { mkdtemp, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { loadClientUploadBuffer } from '@/lib/media/client-upload-buffer'
import {
  pickLargestSize,
  swapObjectKey,
  type MediaRow,
} from '@/lib/media/repair-empty-originals'

type HookArgs = Parameters<typeof loadClientUploadBuffer>[0]
const run = (file: Record<string, unknown> | undefined) =>
  loadClientUploadBuffer({ data: { alt: 'x' }, req: { file } } as unknown as HookArgs)

describe('subida de fotos desde el navegador', () => {
  it('carga el archivo optimizado del temporal para que el original no quede vacío', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'pircas-'))
    const tempFilePath = path.join(dir, 'foto.webp')
    await writeFile(tempFilePath, Buffer.from('contenido-optimizado'))
    const file = { data: Buffer.alloc(0), size: 999, tempFilePath }
    await run(file)
    expect(file.data.toString()).toBe('contenido-optimizado')
    expect(file.size).toBe('contenido-optimizado'.length)
  })

  it('no toca las subidas comunes (con datos en memoria)', async () => {
    const file = { data: Buffer.from('abc'), size: 3 }
    await run(file)
    expect(file.data.toString()).toBe('abc')
    await expect(run(undefined)).resolves.toEqual({ alt: 'x' })
  })

  it('avisa si el temporal también está vacío', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'pircas-'))
    const tempFilePath = path.join(dir, 'vacia.webp')
    await writeFile(tempFilePath, Buffer.alloc(0))
    await expect(run({ data: Buffer.alloc(0), tempFilePath })).rejects.toThrow(/vacía/)
  })
})

describe('reparación de originales vacíos', () => {
  const base = 'https://x.public.blob.vercel-storage.com/abc'
  const row: MediaRow = {
    id: 1,
    filename: 'mampara).webp',
    mimeType: 'image/webp',
    prefix: '',
    objectKey: 'abc',
    url: `${base}/mampara).webp`,
    sizes: {
      thumbnail: { filename: 't.webp', url: `${base}/t.webp`, width: 400, mimeType: 'image/webp' },
      tablet: { filename: 'tb.webp', url: `${base}/tb.webp`, width: 896, mimeType: 'image/webp' },
      desktop: { filename: 'd.webp', url: `${base}/d.webp`, width: 896, mimeType: 'image/webp' },
      og: { filename: 'og.jpg', url: `${base}/og.jpg`, width: 1200, mimeType: 'image/jpeg' },
    },
  }

  it('usa el tamaño más grande con el mismo formato (nunca el JPG para redes)', () => {
    expect(pickLargestSize(row)?.name).toMatch(/tablet|desktop/)
  })

  it('cambia solo la carpeta de la URL', () => {
    expect(swapObjectKey(`${base}/mampara).webp`, 'abc', 'nueva')).toBe(
      'https://x.public.blob.vercel-storage.com/nueva/mampara).webp',
    )
  })
})
