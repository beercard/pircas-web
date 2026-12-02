'use client'

import { useCallback, useEffect, useState } from 'react'

type Status = {
  connected: boolean
  source?: 'panel' | 'env'
  error?: string
  account?: { id: number; nickname: string | null; email: string | null; liveMode: boolean }
}

async function loadStatus(): Promise<Status> {
  try {
    const res = await fetch('/api/globals/payments/mercadopago-status', {
      credentials: 'include',
      cache: 'no-store',
    })
    return res.ok
      ? ((await res.json()) as Status)
      : { connected: false, error: 'No se pudo consultar.' }
  } catch {
    return { connected: false, error: 'No se pudo consultar. Revisá tu conexión.' }
  }
}

/** Estado de la conexión con Mercado Pago, con un botón para volver a probarla. */
export function MercadoPagoStatus() {
  const [status, setStatus] = useState<Status | null>(null)
  const [loading, setLoading] = useState(true)

  const apply = useCallback((next: Status) => {
    setStatus(next)
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadStatus().then(apply)
  }, [apply])

  const check = () => {
    setLoading(true)
    void loadStatus().then(apply)
  }

  const tone = loading
    ? 'idle'
    : status?.connected
      ? status.account?.liveMode
        ? 'ok'
        : 'warn'
      : status?.error
        ? 'error'
        : 'idle'

  return (
    <div className={`mp-status mp-status--${tone}`}>
      <div className="mp-status__body">
        <strong className="mp-status__title">
          {loading
            ? 'Verificando la conexión…'
            : status?.connected
              ? status.account?.liveMode
                ? 'Cuenta conectada: la tienda cobra online'
                : 'Conectada en modo prueba: no cobra de verdad'
              : status?.error
                ? 'Las credenciales no funcionan'
                : 'Mercado Pago no está conectado'}
        </strong>
        <span className="mp-status__text">
          {loading
            ? ' '
            : status?.connected
              ? [
                  status.account?.nickname,
                  status.account?.email,
                  status.source === 'env' ? 'credenciales del servidor' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : status?.error
                ? status.error
                : 'Pegá tu Access Token abajo y guardá. Mientras tanto, los pedidos con Mercado Pago quedan registrados y les enviás el link de pago.'}
        </span>
        {!loading && !status?.connected && (
          <span className="mp-status__text">
            ¿Dónde lo encuentro? Entrá a{' '}
            <a
              href="https://www.mercadopago.com.ar/developers/panel/app"
              target="_blank"
              rel="noreferrer"
            >
              Mercado Pago Developers
            </a>{' '}
            → tu aplicación → Credenciales de producción → copiá el Access Token.
          </span>
        )}
      </div>
      <button type="button" className="mp-status__btn" onClick={check} disabled={loading}>
        {loading ? 'Probando…' : 'Probar conexión'}
      </button>
    </div>
  )
}
