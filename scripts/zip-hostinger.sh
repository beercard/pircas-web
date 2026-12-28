#!/usr/bin/env bash
# Arma el .zip para Hostinger (Aplicación Node.js) YA COMPILADO, en formato standalone.
# Hostinger compartido no llega a compilar el proyecto y exige `.next/standalone`.
#
# Uso: scripts/zip-hostinger.sh ruta/variables.env [salida.zip]
#   - variables.env: las variables de producción (no se suben a git).
#   - SIN_CLAVES=1: el .zip no lleva las variables (Hostinger usa las cargadas en su panel).
# Requiere una base PostgreSQL accesible en DATABASE_URL del entorno solo para compilar
# (las páginas se generan al pedirlas; no se guardan datos de la base en la compilación).
set -euo pipefail
VARS=${1:?Falta la ruta a variables.env}
OUT=${2:-pircas-web-hostinger.zip}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

git -C "$ROOT" archive HEAD | tar -x -C "$WORK"
rm -f "$WORK/.env.example" "$WORK/deploy/hostinger.env.example"
cp "$VARS" "$WORK/variables.env" && cp "$VARS" "$WORK/.env"
cd "$WORK"
# Dependencias planas (sin accesos directos): el .zip no conserva symlinks.
pnpm install --frozen-lockfile --prefer-offline --config.node-linker=hoisted
MIGRATE_ON_BUILD=false NEXT_OUTPUT=standalone pnpm run build
# Accesos directos que quedan en la compilación → copias reales.
find .next/standalone -type l | while read -r l; do t=$(readlink -f "$l"); rm "$l"; cp -r "$t" "$l"; done
cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/ && cp .env .next/standalone/.env
rm -rf .next/cache .next/node_modules && find .next -name '*.map' -delete
if [ "${SIN_CLAVES:-}" = 1 ]; then find . -path ./node_modules -prune -o \( -name .env -o -name variables.env \) -type f -print | xargs -r rm -f; fi
echo "Compilado fuera de Hostinger (standalone) — scripts/build.mjs no vuelve a compilar" > .next/PREBUILT
rm -f "$ROOT/$OUT" && zip -qr -X "$ROOT/$OUT" . -x 'node_modules/*'
echo "Listo: $OUT"
