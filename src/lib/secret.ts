import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

/**
 * Cifrado de credenciales guardadas en la base (AES-256-GCM con una clave derivada de
 * PAYLOAD_SECRET). Si alguien obtiene una copia de la base, no ve los tokens en claro.
 */
const PREFIX = 'enc:v1:'

const key = () =>
  createHash('sha256')
    .update(`pircas-secret:${process.env.PAYLOAD_SECRET ?? ''}`)
    .digest()

export const isEncrypted = (value: string) => value.startsWith(PREFIX)

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return PREFIX + [iv, tag, data].map((b) => b.toString('base64url')).join('.')
}

/** Devuelve el texto en claro, o null si no se puede descifrar (otra clave o dato dañado). */
export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null
  if (!isEncrypted(stored)) return stored
  try {
    const [iv, tag, data] = stored
      .slice(PREFIX.length)
      .split('.')
      .map((p) => Buffer.from(p, 'base64url'))
    const decipher = createDecipheriv('aes-256-gcm', key(), iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}

/** Versión para mostrar en el panel: prefijo y últimos 4 caracteres. */
export function maskSecret(plain: string): string {
  const prefix = plain.match(/^(APP_USR|TEST)-/)?.[0] ?? ''
  return `${prefix}••••••••${plain.slice(-4)}`
}

export const isMasked = (value: unknown): boolean =>
  typeof value === 'string' && value.includes('•')
