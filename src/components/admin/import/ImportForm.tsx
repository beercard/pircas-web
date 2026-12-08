'use client'

import { toast } from '@payloadcms/ui'
import { useState } from 'react'

import type { ImportRow } from '@/lib/shop/import/parse'

type Preview = {
  ok: boolean
  error?: string
  sheets: { name: string; rows: number; missing: string[] }[]
  sheet?: string
  rows?: ImportRow[]
  issues?: string[]
  columns?: string[]
  plan?: {
    create: string[]
    update: string[]
    noPrice: string[]
    warnings: string[]
    grouped?: string[]
  }
  missing?: { id: number; name: string }[]
  batch?: number
}

type RowResult = {
  code: string
  name: string
  action: 'created' | 'updated' | 'unchanged' | 'error'
  id?: number
  message?: string
  photo?: 'found' | 'kept' | 'none'
  merged?: number
}

type Done = {
  results: RowResult[]
  related: number
  hidden: number
}

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function ImportForm({ apiRoute, adminRoute }: { apiRoute: string; adminRoute: string }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState<{ step: string; done: number; total: number } | null>(
    null,
  )
  const [hideMissing, setHideMissing] = useState(false)
  const [replacePhotos, setReplacePhotos] = useState(false)
  const [done, setDone] = useState<Done | null>(null)

  const call = async <T,>(body: unknown): Promise<T> => {
    const res = await fetch(`${apiRoute}/products/import`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json().catch(() => null)
    if (!res.ok) {
      const message = json?.errors?.[0]?.message || json?.message || 'No se pudo completar.'
      throw new Error(message)
    }
    return json as T
  }

  const runPreview = async (f: File, sheet?: string) => {
    setLoading(true)
    setDone(null)
    try {
      const data = await call<Preview>({ phase: 'preview', file: await toBase64(f), sheet })
      setPreview(data)
      setHideMissing(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo leer el archivo.')
      setPreview(null)
    } finally {
      setLoading(false)
    }
  }

  const runImport = async () => {
    if (!preview?.rows?.length) return
    const rows = preview.rows
    const size = preview.batch ?? 20
    const chunks: ImportRow[][] = []
    for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size))
    const hideIds = hideMissing ? (preview.missing ?? []).map((m) => m.id) : []
    const hideChunks: number[][] = []
    for (let i = 0; i < hideIds.length; i += size) hideChunks.push(hideIds.slice(i, i + size))
    const total = chunks.length * 2 + hideChunks.length
    let step = 0
    const results: RowResult[] = []
    let related = 0
    let hidden = 0
    setLoading(true)
    try {
      for (const chunk of chunks) {
        setProgress({ step: 'Cargando productos', done: step, total })
        const r = await call<{ results: RowResult[] }>({
          phase: 'upsert',
          rows: chunk,
          replacePhotos,
        })
        results.push(...r.results)
        step++
      }
      for (const chunk of chunks) {
        setProgress({ step: 'Vinculando productos afines', done: step, total })
        const r = await call<{ updated: number }>({ phase: 'related', rows: chunk, all: rows })
        related += r.updated
        step++
      }
      for (const ids of hideChunks) {
        setProgress({
          step: 'Sacando de la tienda lo que no está en la planilla',
          done: step,
          total,
        })
        const r = await call<{ hidden: number }>({ phase: 'hide', ids })
        hidden += r.hidden
        step++
      }
      setDone({ results, related, hidden })
      setPreview(null)
      setFile(null)
      toast.success('Importación terminada.')
    } catch (err) {
      setDone({ results, related, hidden })
      toast.error(
        `${err instanceof Error ? err.message : 'Se cortó la importación.'} Podés volver a importar el mismo archivo: lo que ya se cargó queda sin cambios.`,
      )
    } finally {
      setLoading(false)
      setProgress(null)
    }
  }

  const plan = preview?.plan
  const validSheets = preview?.sheets.filter((s) => s.missing.length === 0 && s.rows > 0) ?? []

  return (
    <div className="pi__form">
      <div className="pi__drop">
        <label htmlFor="pi-file">
          <strong>Archivo Excel (.xlsx)</strong>
          <input
            id="pi-file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            disabled={loading}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              setFile(f)
              setPreview(null)
              if (f) void runPreview(f)
            }}
          />
        </label>
        {loading && !progress && <p role="status">Leyendo la planilla…</p>}
      </div>

      {preview && !preview.ok && (
        <div className="pp__warn" role="alert">
          <strong>{preview.error}</strong>
          <ul>
            {preview.sheets.map((s) => (
              <li key={s.name}>
                Hoja “{s.name}”:{' '}
                {s.missing.length ? `faltan ${s.missing.join(', ')}` : `${s.rows} filas`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {preview?.ok && plan && (
        <section className="pi__preview" aria-label="Vista previa">
          {validSheets.length > 1 && file && (
            <label className="pi__sheet">
              Hoja a importar
              <select
                value={preview.sheet}
                disabled={loading}
                onChange={(e) => void runPreview(file, e.target.value)}
              >
                {validSheets.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} ({plural(s.rows, 'producto', 'productos')})
                  </option>
                ))}
              </select>
            </label>
          )}
          <ul className="pi__stats">
            <li>
              <b>{preview.rows?.length ?? 0}</b> productos en la hoja “{preview.sheet}”
            </li>
            <li className="is-new">
              <b>{plan.create.length}</b> nuevos
            </li>
            <li>
              <b>{plan.update.length}</b> ya existen (se actualizan)
            </li>
            {plan.noPrice.length > 0 && (
              <li className="is-warn">
                <b>{plan.noPrice.length}</b> sin precio (se cargan, no se venden)
              </li>
            )}
          </ul>
          <p className="pi__cols">Columnas reconocidas: {preview.columns?.join(' · ')}</p>

          {(plan.grouped?.length ?? 0) > 0 && (
            <details className="pi__note">
              <summary>
                {plural(
                  plan.grouped!.length,
                  'producto con varias medidas (el ancho se elige en la ficha)',
                  'productos con varias medidas (el ancho se elige en la ficha)',
                )}
              </summary>
              <ul className="pi__list">
                {plan.grouped!.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </details>
          )}

          {(preview.issues?.length ?? 0) + plan.warnings.length > 0 && (
            <details className="pp__warn" open={Boolean(preview.issues?.length)}>
              <summary>
                {plural(
                  (preview.issues?.length ?? 0) + plan.warnings.length,
                  'aviso para revisar',
                  'avisos para revisar',
                )}
              </summary>
              <ul className="pi__list">
                {[...(preview.issues ?? []), ...plan.warnings].map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </details>
          )}

          <div className="pi__options">
            {(preview.missing?.length ?? 0) > 0 && (
              <div className="pi__missing">
                <label className="pi__check">
                  <input
                    type="checkbox"
                    checked={hideMissing}
                    disabled={loading}
                    onChange={(e) => setHideMissing(e.target.checked)}
                  />
                  <span>
                    Sacar de la tienda los{' '}
                    <b>{plural(preview.missing!.length, 'producto', 'productos')}</b> que no están
                    en esta planilla
                  </span>
                </label>
                <details>
                  <summary>Ver cuáles</summary>
                  <ul className="pi__list">
                    {preview.missing!.map((m) => (
                      <li key={m.id}>
                        <a
                          href={`${adminRoute}/collections/products/${m.id}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {m.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
                <p className="pi__hint">
                  Marcalo solo si la planilla es la lista completa (por ejemplo la hoja
                  “Productos”). Si importás solo una parte, como las ventanas, dejalo sin marcar.
                </p>
              </div>
            )}
            <label className="pi__check">
              <input
                type="checkbox"
                checked={replacePhotos}
                disabled={loading}
                onChange={(e) => setReplacePhotos(e.target.checked)}
              />
              <span>
                Reemplazar las fotos de los productos que ya tienen, según la columna Foto
              </span>
            </label>
          </div>

          <button
            type="button"
            className="pd-btn pd-btn--primary"
            disabled={loading}
            onClick={() => void runImport()}
          >
            {loading
              ? 'Importando…'
              : `Importar ${plural(preview.rows?.length ?? 0, 'producto', 'productos')}`}
          </button>
        </section>
      )}

      {progress && (
        <div className="pi__progress" role="status" aria-live="polite">
          <span>{progress.step}…</span>
          <progress max={progress.total} value={progress.done} />
        </div>
      )}

      {done && <ImportResult done={done} adminRoute={adminRoute} />}
    </div>
  )
}

function ImportResult({ done, adminRoute }: { done: Done; adminRoute: string }) {
  const count = (a: RowResult['action']) => done.results.filter((r) => r.action === a).length
  const errors = done.results.filter((r) => r.action === 'error')
  const notes = done.results.filter((r) => r.message && r.action !== 'error')
  const noPhoto = done.results.filter((r) => r.photo === 'none' && r.action !== 'error')
  const merged = done.results.reduce((n, r) => n + (r.merged ?? 0), 0)
  return (
    <section className="pi__done" aria-label="Resultado">
      <h2>Listo</h2>
      <ul className="pi__stats">
        <li className="is-new">
          <b>{count('created')}</b> creados
        </li>
        <li>
          <b>{count('updated')}</b> actualizados
        </li>
        <li>
          <b>{count('unchanged')}</b> sin cambios
        </li>
        <li>
          <b>{done.related}</b> con “También te puede interesar” actualizado
        </li>
        {merged > 0 && (
          <li className="is-warn">
            <b>{merged}</b> productos sueltos por medida pasaron a ser medidas de otro (salieron de la
            tienda)
          </li>
        )}
        {done.hidden > 0 && (
          <li className="is-warn">
            <b>{done.hidden}</b> sacados de la tienda
          </li>
        )}
        {errors.length > 0 && (
          <li className="is-error">
            <b>{errors.length}</b> con error
          </li>
        )}
      </ul>
      {errors.length > 0 && (
        <div className="pp__warn" role="alert">
          <strong>No se pudieron guardar:</strong>
          <ul className="pi__list">
            {errors.map((r) => (
              <li key={r.code}>
                {r.code} · {r.name}: {r.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {noPhoto.length > 0 && (
        <details className="pi__note">
          <summary>
            {plural(noPhoto.length, 'producto quedó sin foto', 'productos quedaron sin foto')}
          </summary>
          <p>
            Subí la foto en “Fotos y archivos” con el nombre de la columna Foto (o completá “Nombre
            en la planilla”) y volvé a importar.
          </p>
          <ul className="pi__list">
            {noPhoto.map((r) => (
              <li key={r.code}>
                {r.id ? (
                  <a href={`${adminRoute}/collections/products/${r.id}`}>{r.name}</a>
                ) : (
                  r.name
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {notes.length > 0 && (
        <details className="pi__note">
          <summary>{plural(notes.length, 'aviso', 'avisos')}</summary>
          <ul className="pi__list">
            {notes.map((r) => (
              <li key={r.code}>{r.message}</li>
            ))}
          </ul>
        </details>
      )}
      <p>
        <a className="pd-btn" href={`${adminRoute}/collections/products`}>
          Ver todos los productos
        </a>{' '}
        <a className="pd-btn" href="/tienda" target="_blank" rel="noreferrer">
          Ver la tienda
        </a>
      </p>
    </section>
  )
}
