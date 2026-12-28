/**
 * `pnpm run build`: compila la web. En hostings donde el comando de compilación es fijo
 * (Hostinger: "pnpm run build"), con MIGRATE_ON_BUILD=true en las variables también aplica los
 * cambios pendientes de la base (payload migrate) antes de compilar.
 *
 * - Lee variables.env (sin punto) si existe, sin pisar las que vienen del hosting.
 * - Vercel usa build:vercel (ya migra antes) y Docker migra al iniciar: ahí no se define
 *   MIGRATE_ON_BUILD y esto solo compila.
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { parseEnv } from 'node:util'

try {
  const vars = parseEnv(fs.readFileSync('variables.env', 'utf8'))
  for (const [key, value] of Object.entries(vars)) {
    if (process.env[key] === undefined || process.env[key] === '') process.env[key] = value
  }
} catch {
  // Sin variables.env: se usan las del entorno.
}

const run = (cmd, args, nodeOptions = '') => {
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, NODE_OPTIONS: `--no-deprecation ${nodeOptions}`.trim() },
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

if (process.env.MIGRATE_ON_BUILD === 'true') {
  console.log('> Aplicando cambios pendientes de la base (payload migrate)…')
  run('payload', ['migrate'])
}
// Zip ya compilado (.next/PREBUILT): en hostings con poca CPU (Hostinger compartido) la
// compilación puede tardar demasiado o colgarse; ahí solo se aplican las migraciones.
if (fs.existsSync('.next/PREBUILT') && fs.existsSync('.next/BUILD_ID')) {
  console.log('> La compilación ya viene hecha (.next/PREBUILT): no se vuelve a compilar.')
  relinkExternals()
} else {
  // --webpack (build:hostinger): compila dentro de Hostinger, donde Turbopack se cuelga.
  const webpack = process.argv.includes('--webpack') ? ['--webpack'] : []
  run('next', ['build', ...webpack], '--max-old-space-size=3072')
}

/**
 * La compilación enlaza algunos paquetes (sharp, pg, pino…) en .next/node_modules con accesos
 * directos a node_modules/.pnpm. Un .zip no los conserva: se guardan en
 * .next/prebuilt-links.json y se recrean acá, después de instalar las dependencias.
 */
function relinkExternals() {
  let links
  try {
    links = JSON.parse(fs.readFileSync('.next/prebuilt-links.json', 'utf8'))
  } catch {
    return
  }
  fs.rmSync('.next/node_modules', { recursive: true, force: true })
  fs.mkdirSync('.next/node_modules', { recursive: true })
  for (const [name, target] of Object.entries(links)) {
    const link = `.next/node_modules/${name}`
    if (!fs.existsSync(new URL(`../.next/node_modules/${target}`, import.meta.url))) {
      console.warn(`> Aviso: no se encontró ${target} para ${name}`)
    }
    fs.symlinkSync(target, link)
  }
  console.log(`> ${Object.keys(links).length} paquetes enlazados en .next/node_modules.`)
}
