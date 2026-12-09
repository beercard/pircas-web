import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { loadEnvFile } from '@/lib/env-file'

describe('variables.env', () => {
  afterEach(() => {
    delete process.env.PRUEBA_ENV_A
    delete process.env.PRUEBA_ENV_B
  })

  it('carga el archivo sin pisar lo que viene del hosting', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'env-')), 'variables.env')
    fs.writeFileSync(
      file,
      '# comentario\nPRUEBA_ENV_A=postgresql://u:p@h/db?sslmode=require&x=1\nPRUEBA_ENV_B="desde archivo"\n',
    )
    process.env.PRUEBA_ENV_B = 'desde panel'
    expect(loadEnvFile(file)).toEqual(['PRUEBA_ENV_A'])
    expect(process.env.PRUEBA_ENV_A).toBe('postgresql://u:p@h/db?sslmode=require&x=1')
    expect(process.env.PRUEBA_ENV_B).toBe('desde panel')
  })

  it('sin archivo no hace nada', () => {
    expect(loadEnvFile('/no/existe/variables.env')).toEqual([])
  })
})
