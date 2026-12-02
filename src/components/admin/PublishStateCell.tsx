'use client'

import { useEffect, useState } from 'react'

type Pending = { changed: { id: number }[]; never: { id: number }[] }

// Una sola consulta para todas las filas del listado (se renueva al volver a la página).
let request: Promise<Pending | null> | null = null
let requestedAt = 0

function loadPending(): Promise<Pending | null> {
  if (!request || Date.now() - requestedAt > 5000) {
    requestedAt = Date.now()
    request = fetch('/api/products/pending', { credentials: 'include' })
      .then((r) => (r.ok ? (r.json() as Promise<Pending>) : null))
      .catch(() => null)
  }
  return request
}

/** Columna "Publicación": avisa si lo que se ve en el panel todavía no está en la web. */
export function PublishStateCell({ rowData }: { rowData?: { id?: number | string } }) {
  const [state, setState] = useState<'changed' | 'never' | 'ok' | null>(null)
  const id = Number(rowData?.id)

  useEffect(() => {
    let alive = true
    loadPending().then((p) => {
      if (!alive || !p) return
      setState(
        p.changed.some((r) => r.id === id)
          ? 'changed'
          : p.never.some((r) => r.id === id)
            ? 'never'
            : 'ok',
      )
    })
    return () => {
      alive = false
    }
  }, [id])

  if (state === 'changed')
    return (
      <span
        className="pircas-pub pircas-pub--changed"
        title="Lo que ves en el panel todavía no está en la web. Abrí el producto y tocá Publicar cambios."
      >
        Cambios sin publicar
      </span>
    )
  if (state === 'never') return <span className="pircas-pub pircas-pub--never">Borrador</span>
  if (state === 'ok') return <span className="pircas-pub pircas-pub--ok">Publicado</span>
  return <span className="pircas-pub">…</span>
}
