import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { driveImportEndpoint, drivePickerConfig } from '@/lib/media/drive-import'

const ENV = {
  GOOGLE_DRIVE_CLIENT_ID: 'cliente.apps.googleusercontent.com',
  GOOGLE_DRIVE_API_KEY: 'clave',
  GOOGLE_DRIVE_APP_ID: '1234567890',
}

const body = { fileId: '1AbCdEfGhIjKlMnOp', accessToken: 'ya29.token-de-prueba-largo' }

function fakeReq(json: unknown, user: unknown = { id: 1 }) {
  const create = vi.fn(async ({ file }: { file: { name: string } }) => ({
    id: 7,
    filename: file.name,
  }))
  return { req: { user, json: async () => json, payload: { create } }, create }
}

const call = (req: unknown) =>
  (driveImportEndpoint.handler as (r: unknown) => Promise<Response>)(req)

describe('fotos desde Google Drive', () => {
  beforeEach(() => Object.assign(process.env, ENV))
  afterEach(() => {
    for (const k of Object.keys(ENV)) delete process.env[k]
    vi.unstubAllGlobals()
  })

  it('el botón aparece solo con las tres variables configuradas', () => {
    expect(drivePickerConfig()).toEqual({
      clientId: ENV.GOOGLE_DRIVE_CLIENT_ID,
      apiKey: ENV.GOOGLE_DRIVE_API_KEY,
      appId: ENV.GOOGLE_DRIVE_APP_ID,
    })
    delete process.env.GOOGLE_DRIVE_APP_ID
    expect(drivePickerConfig()).toBeNull()
  })

  it('sin sesión no hace nada', async () => {
    const { req } = fakeReq(body, null)
    await expect(call(req)).rejects.toMatchObject({ status: 401 })
  })

  it('descarga la foto de Drive y la guarda como una subida', async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3])
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url.includes('alt=media')
        ? new Response(bytes)
        : Response.json({ name: 'puerta-103.jpg', mimeType: 'image/jpeg', size: '6' }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { req, create } = fakeReq(body)
    const res = await call(req)
    expect(await res.json()).toEqual({ ok: true, id: 7, filename: 'puerta-103.jpg' })
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      headers: { Authorization: `Bearer ${body.accessToken}` },
    })
    const arg = create.mock.calls[0][0] as unknown as {
      collection: string
      file: { data: Buffer; mimetype: string; name: string; size: number }
    }
    expect(arg.collection).toBe('media')
    expect(arg.file).toMatchObject({ mimetype: 'image/jpeg', name: 'puerta-103.jpg', size: 6 })
    expect([...arg.file.data]).toEqual([...bytes])
  })

  it('las fotos HEIC del iPhone se rechazan con una explicación', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ name: 'IMG_0001.HEIC', mimeType: 'image/heif', size: '9' })),
    )
    const { req, create } = fakeReq(body)
    await expect(call(req)).rejects.toThrow(/HEIC/)
    expect(create).not.toHaveBeenCalled()
  })

  it('si Google no da permiso, avisa que hay que volver a elegirla', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 403 })))
    const { req } = fakeReq(body)
    await expect(call(req)).rejects.toMatchObject({ status: 403 })
  })

  it('rechaza ids raros', async () => {
    const { req } = fakeReq({ ...body, fileId: '../../etc' })
    await expect(call(req)).rejects.toMatchObject({ status: 400 })
  })
})
