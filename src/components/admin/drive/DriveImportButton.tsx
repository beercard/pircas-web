'use client'

import { Button } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import type { DrivePickerConfig } from '@/lib/media/drive-import'

// Tipos mínimos de los scripts de Google (Picker y Google Identity Services).
type PickedDoc = { id: string; name?: string; mimeType?: string }
type PickerResponse = { action: string; docs?: PickedDoc[] }
type TokenResponse = { access_token?: string; error?: string }
type GooglePicker = {
  Action: { PICKED: string; CANCEL: string }
  ViewId: { DOCS_IMAGES: string }
  Feature: { MULTISELECT_ENABLED: string; SUPPORT_DRIVES: string }
  DocsView: new (viewId: string) => {
    setIncludeFolders: (v: boolean) => unknown
    setSelectFolderEnabled: (v: boolean) => unknown
    setMimeTypes: (v: string) => unknown
  }
  PickerBuilder: new () => PickerBuilder
}
type PickerBuilder = {
  addView: (v: unknown) => PickerBuilder
  enableFeature: (f: string) => PickerBuilder
  setOAuthToken: (t: string) => PickerBuilder
  setDeveloperKey: (k: string) => PickerBuilder
  setAppId: (id: string) => PickerBuilder
  setLocale: (l: string) => PickerBuilder
  setTitle: (t: string) => PickerBuilder
  setCallback: (cb: (r: PickerResponse) => void) => PickerBuilder
  build: () => { setVisible: (v: boolean) => void }
}
type GoogleGlobal = {
  picker: GooglePicker
  accounts: {
    oauth2: {
      initTokenClient: (o: {
        client_id: string
        scope: string
        callback: (r: TokenResponse) => void
        error_callback?: (e: { type?: string }) => void
      }) => { requestAccessToken: (o?: { prompt?: string }) => void }
    }
  }
}
type GapiGlobal = { load: (lib: string, cb: () => void) => void }
declare global {
  interface Window {
    google?: GoogleGlobal
    gapi?: GapiGlobal
  }
}

const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif'

const loadScript = (src: string) =>
  new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve()
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`No se pudo cargar ${src}`))
    document.head.appendChild(s)
  })

let ready: Promise<void> | null = null
/** Carga una sola vez los scripts de Google y la librería del selector. */
function loadGoogle(): Promise<void> {
  ready ??= Promise.all([
    loadScript('https://accounts.google.com/gsi/client'),
    loadScript('https://apis.google.com/js/api.js'),
  ])
    .then(() => new Promise<void>((resolve) => window.gapi!.load('picker', () => resolve())))
    .catch((err) => {
      ready = null
      throw err
    })
  return ready
}

// El permiso dura una hora: se reutiliza para no pedir la cuenta cada vez.
let cachedToken: { value: string; until: number } | null = null

function requestToken(clientId: string): Promise<string> {
  if (cachedToken && cachedToken.until > Date.now()) return Promise.resolve(cachedToken.value)
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      // Solo los archivos que se eligen en el selector (no todo el Drive).
      scope: 'https://www.googleapis.com/auth/drive.file',
      callback: (r) => {
        if (!r.access_token) return reject(new Error(r.error || 'Sin permiso de Google.'))
        cachedToken = { value: r.access_token, until: Date.now() + 50 * 60 * 1000 }
        resolve(r.access_token)
      },
      error_callback: (e) =>
        reject(new Error(e.type === 'popup_closed' ? 'cancelado' : 'No se pudo abrir Google.')),
    })
    client.requestAccessToken({ prompt: cachedToken ? '' : 'select_account' })
  })
}

type Status =
  | { kind: 'idle' }
  | { kind: 'working'; done: number; total: number; current?: string }
  | { kind: 'done'; ok: number; errors: string[] }
  | { kind: 'error'; message: string }

/**
 * Botón "Elegir desde Google Drive": abre el selector de Google y sube las fotos elegidas a
 * Fotos y archivos. Con `onUploaded` (campos de foto de un producto, obra, etc.) entrega los ids
 * de las fotos subidas para cargarlas en el campo; sin él, refresca la lista de Fotos y archivos.
 */
export function DriveImportButton({
  config,
  multiple = true,
  onUploaded,
  disabled,
}: {
  config: DrivePickerConfig
  multiple?: boolean
  onUploaded?: (ids: (string | number)[]) => void
  disabled?: boolean
}) {
  const router = useRouter()
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const busy = status.kind === 'working'

  const upload = async (docs: PickedDoc[], token: string) => {
    const errors: string[] = []
    const ids: (string | number)[] = []
    let ok = 0
    for (const [i, d] of docs.entries()) {
      setStatus({ kind: 'working', done: i, total: docs.length, current: d.name })
      try {
        const res = await fetch('/api/media/drive-import', {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ fileId: d.id, accessToken: token }),
        })
        if (res.ok) {
          ok++
          const j = (await res.json().catch(() => null)) as { id?: string | number } | null
          if (j?.id != null) ids.push(j.id)
        } else {
          const j = (await res.json().catch(() => null)) as {
            errors?: { message?: string }[]
          } | null
          errors.push(j?.errors?.[0]?.message || `${d.name ?? d.id}: no se pudo subir.`)
        }
      } catch {
        errors.push(`${d.name ?? d.id}: se cortó la conexión.`)
      }
    }
    setStatus({ kind: 'done', ok, errors })
    if (onUploaded) {
      if (ids.length) onUploaded(ids)
    } else router.refresh()
  }

  const open = async () => {
    try {
      setStatus({ kind: 'idle' })
      await loadGoogle()
      const token = await requestToken(config.clientId)
      const g = window.google!.picker
      const view = new g.DocsView(g.ViewId.DOCS_IMAGES)
      view.setIncludeFolders(true)
      view.setSelectFolderEnabled(false)
      view.setMimeTypes(IMAGE_TYPES)
      const builder = new g.PickerBuilder().addView(view).enableFeature(g.Feature.SUPPORT_DRIVES)
      if (multiple) builder.enableFeature(g.Feature.MULTISELECT_ENABLED)
      builder
        .setOAuthToken(token)
        .setDeveloperKey(config.apiKey)
        .setAppId(config.appId)
        .setLocale('es')
        .setTitle(multiple ? 'Elegí las fotos (podés marcar varias)' : 'Elegí una foto')
        .setCallback((r) => {
          if (r.action === g.Action.PICKED && r.docs?.length)
            void upload(multiple ? r.docs : r.docs.slice(0, 1), token)
        })
        .build()
        .setVisible(true)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo abrir Google Drive.'
      if (message !== 'cancelado') setStatus({ kind: 'error', message })
    }
  }

  return (
    <div className={onUploaded ? 'drive-import drive-import--field' : 'drive-import'}>
      <Button
        buttonStyle="secondary"
        size={onUploaded ? 'small' : 'large'}
        onClick={open}
        disabled={busy || disabled}
      >
        {busy ? 'Subiendo fotos…' : 'Elegir desde Google Drive'}
      </Button>
      <p className="drive-import__status" role="status" aria-live="polite">
        {status.kind === 'working' &&
          `Subiendo ${status.done + 1} de ${status.total}${status.current ? `: ${status.current}` : ''}`}
        {status.kind === 'done' &&
          `${status.ok} ${status.ok === 1 ? 'foto subida' : 'fotos subidas'}${
            status.errors.length ? `, ${status.errors.length} con problema:` : '.'
          }`}
        {status.kind === 'error' && status.message}
      </p>
      {status.kind === 'done' && status.errors.length > 0 && (
        <ul className="drive-import__errors">
          {status.errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
