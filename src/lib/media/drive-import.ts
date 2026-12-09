/**
 * Fotos desde Google Drive (botón "Elegir desde Google Drive" en Fotos y archivos).
 *
 * El navegador abre el selector de Google (Google Picker) con un permiso de acceso solo a los
 * archivos que la persona elige (scope `drive.file`) y manda acá el id de cada foto con ese
 * permiso. El servidor la descarga directo de Drive y la guarda como cualquier subida: así no
 * pasa por el navegador ni choca con el límite de tamaño de las funciones de Vercel.
 */
import { APIError, type Endpoint } from 'payload'
import { z } from 'zod'

/** Configuración pública del selector (sale de las variables de entorno del proyecto). */
export type DrivePickerConfig = { clientId: string; apiKey: string; appId: string }

export function drivePickerConfig(): DrivePickerConfig | null {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID?.trim()
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim()
  const appId = process.env.GOOGLE_DRIVE_APP_ID?.trim()
  return clientId && apiKey && appId ? { clientId, apiKey, appId } : null
}

/** Los formatos de foto que acepta "Fotos y archivos". */
export const DRIVE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
export const DRIVE_MAX_BYTES = 25 * 1024 * 1024

const bodySchema = z.object({
  fileId: z.string().regex(/^[\w-]{10,200}$/),
  accessToken: z.string().min(20).max(4096),
})

type DriveFile = { name?: string; mimeType?: string; size?: string }

const DRIVE = 'https://www.googleapis.com/drive/v3/files'

/** POST /api/media/drive-import { fileId, accessToken } → la foto guardada. */
export const driveImportEndpoint: Omit<Endpoint, 'root'> = {
  path: '/drive-import',
  method: 'post',
  handler: async (req) => {
    if (!req.user) throw new APIError('No autorizado.', 401)
    if (!drivePickerConfig()) throw new APIError('Google Drive no está configurado.', 400)
    const parsed = bodySchema.safeParse(await req.json?.().catch(() => null))
    if (!parsed.success) throw new APIError('Pedido inválido.', 400)
    const { fileId, accessToken } = parsed.data
    const auth = { Authorization: `Bearer ${accessToken}` }

    const metaRes = await fetch(
      `${DRIVE}/${encodeURIComponent(fileId)}?fields=name,mimeType,size&supportsAllDrives=true`,
      { headers: auth, cache: 'no-store' },
    )
    if (metaRes.status === 401 || metaRes.status === 403)
      throw new APIError('Google no dio permiso para leer la foto. Volvé a elegirla.', 403)
    if (!metaRes.ok) throw new APIError('No se encontró la foto en Google Drive.', 404)
    const meta = (await metaRes.json()) as DriveFile
    const name = (meta.name ?? 'foto').trim()
    const size = Number(meta.size ?? 0)

    if (!DRIVE_IMAGE_TYPES.includes(meta.mimeType ?? '')) {
      const heic = /hei[cf]/i.test(meta.mimeType ?? '') || /\.hei[cf]$/i.test(name)
      throw new APIError(
        heic
          ? `${name}: es una foto HEIC (iPhone). Abrila en Drive, descargala como JPG y subila.`
          : `${name}: el formato no es una foto JPG, PNG, WebP o AVIF.`,
        400,
      )
    }
    if (size > DRIVE_MAX_BYTES)
      throw new APIError(`${name}: pesa más de 25 MB. Achicala antes de subirla.`, 400)

    const fileRes = await fetch(
      `${DRIVE}/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      { headers: auth, cache: 'no-store' },
    )
    if (!fileRes.ok) throw new APIError(`${name}: no se pudo descargar de Google Drive.`, 502)
    const data = Buffer.from(await fileRes.arrayBuffer())
    if (!data.length) throw new APIError(`${name}: la foto llegó vacía.`, 502)
    if (data.length > DRIVE_MAX_BYTES)
      throw new APIError(`${name}: pesa más de 25 MB. Achicala antes de subirla.`, 400)

    const doc = await req.payload.create({
      collection: 'media',
      data: {},
      file: { data, mimetype: meta.mimeType!, name, size: data.length },
      req,
      overrideAccess: false,
      user: req.user,
    })
    return Response.json({ ok: true, id: doc.id, filename: doc.filename })
  },
}
