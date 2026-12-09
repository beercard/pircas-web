/**
 * Variables desde `variables.env` (archivo SIN punto en la raíz del proyecto).
 *
 * Algunos hostings (p. ej. subir un .zip a Hostinger) descartan los archivos ocultos como
 * `.env` o no los pasan al proceso. Si existe `variables.env`, sus valores se cargan al iniciar,
 * sin pisar las variables que ya vienen del panel del hosting. Se importa primero en
 * next.config.ts y en payload.config.ts (compilación, migraciones y servidor).
 */
import fs from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

export const ENV_FILE = 'variables.env'

export function loadEnvFile(file = path.resolve(process.cwd(), ENV_FILE)): string[] {
  let text: string
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return []
  }
  const loaded: string[] = []
  for (const [key, value] of Object.entries(parseEnv(text))) {
    if (process.env[key] === undefined || process.env[key] === '') {
      process.env[key] = value
      loaded.push(key)
    }
  }
  return loaded
}

loadEnvFile()
