# Publicar en Hostinger (Aplicación Node.js) con pircas.com.ar

La web es una aplicación Node.js (Next.js + Payload CMS): no se sube por el Administrador de
archivos ni por FTP. En los planes **Business** y **Cloud** de Hostinger se publica como
**Aplicación Node.js**, conectada a GitHub o subiendo un .zip.

**Qué queda igual:** la base de datos sigue en **Neon** y las fotos en **Vercel Blob**. No se
mueven datos: productos, pedidos, fotos y usuarios son los mismos.

---

## 1. Crear la aplicación

hPanel → **Sitios web** → **Agregar sitio web** → **Aplicación web Node.js**.

Origen del código (elegir uno):

- **GitHub (recomendado):** conectar la cuenta y elegir el repositorio `beercard/pircas-web`,
  rama `main`. Cada cambio publicado se despliega solo.
- **Subir archivos:** subir `pircas-web.zip` (el proyecto sin `node_modules`).

## 2. Configuración de compilación

| Campo | Valor |
|---|---|
| Framework | Next.js |
| Versión de Node.js | **22** (mínimo 20.9) |
| Directorio raíz | `/` |
| Gestor de paquetes | **pnpm** (el proyecto trae `pnpm-lock.yaml`) |
| Comando de instalación | `pnpm install --frozen-lockfile` |
| Comando de compilación | `pnpm run build` (o `pnpm run build:hostinger`) — con `MIGRATE_ON_BUILD=true` en las variables aplica los cambios de la base antes de compilar |
| Comando de inicio | `pnpm start` |
| Directorio de salida | `.next` |

`build:hostinger` primero aplica los cambios pendientes de la base (`payload migrate`) y después
compila. Por eso las variables de entorno tienen que estar cargadas **antes** de la primera
compilación.

## 3. Variables de entorno

En la configuración de la aplicación → **Variables de entorno**. Ver la lista completa con
explicaciones en [`deploy/hostinger.env.example`](../deploy/hostinger.env.example).

| Variable | De dónde sale |
|---|---|
| `DATABASE_URL` | Vercel → proyecto `pircas-web` → Settings → Environment Variables → `DATABASE_URL` (ojo: copiar el valor completo). O desde Neon → Connection string (con "pooled"). |
| `BLOB_READ_WRITE_TOKEN` | Vercel → Settings → Environment Variables → `BLOB_READ_WRITE_TOKEN`. O Vercel → Storage → `pircas-media` → `.env.local`. |
| `PAYLOAD_SECRET` | **Nuevo.** Generar uno al azar (ver abajo). En Vercel está guardado como "sensible" y no se puede leer. |
| `PREVIEW_SECRET` | **Nuevo**, igual que el anterior. |
| `NEXT_PUBLIC_SITE_URL` | `https://pircas.com.ar` |
| `INTERNAL_URL` | `https://pircas.com.ar` |
| `NODE_ENV` | `production` |

Para generar los secretos: en una terminal `openssl rand -hex 32`, o cualquier generador de
contraseñas de 64 caracteres. Uno distinto para cada variable.

Opcionales (si se usan): `SMTP_*` (correo; con una casilla de Hostinger: `smtp.hostinger.com`,
puerto 465, `SMTP_SECURE=true`), `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`,
`GOOGLE_DRIVE_CLIENT_ID` / `_API_KEY` / `_APP_ID`, `WHATSAPP_NUMBER`.

## 4. Dominio pircas.com.ar

1. En la aplicación → **Dominios** → conectar `pircas.com.ar` (y `www.pircas.com.ar`).
2. El dominio `.com.ar` se administra en **NIC Argentina** (nic.ar → Trámites → Delegar).
   Delegarlo a los servidores de nombres que indique Hostinger (normalmente
   `ns1.dns-parking.com` y `ns2.dns-parking.com`).
   - Si el dominio ya tiene correo funcionando en otro lado, antes de delegar copiar sus
     registros MX/TXT en la zona DNS de Hostinger.
3. La delegación tarda entre unos minutos y 24 h. Hostinger activa el certificado HTTPS solo.

## 5. Después de publicar

1. Abrir `https://pircas.com.ar/api/health` → tiene que decir `{"ok":true,"db":"up"}`.
2. Entrar a `https://pircas.com.ar/admin` con el mismo usuario y contraseña de siempre (hay que
   volver a iniciar sesión porque cambió el secreto).
3. **Mercado Pago:** Configuración → Pagos → volver a pegar el Access Token (estaba cifrado con
   el secreto anterior).
4. Probar una consulta del formulario y una compra de prueba.
5. Si se usa Turnstile o el botón de Google Drive: agregar `pircas.com.ar` en sus
   configuraciones (dominios / orígenes autorizados).
6. Google Search Console: verificar el dominio y enviar `https://pircas.com.ar/sitemap.xml`.

## 6. Vercel

Mientras se prueba Hostinger, Vercel puede seguir funcionando en `pircas-web.vercel.app` (usan la
misma base). Cuando el dominio ya funcione en Hostinger, **desconectar Vercel de GitHub o pausar
el proyecto**, para que cada cambio no se compile en los dos lados. No borrar el almacenamiento
de fotos (`pircas-media`) ni la base Neon: los sigue usando Hostinger.

## Problemas comunes

| Síntoma | Causa / solución |
|---|---|
| La compilación se corta por memoria | El plan tiene poca RAM para compilar. Probar el plan Cloud o pedir a soporte más memoria para el build. |
| `PAYLOAD_SECRET es obligatorio en producción` | Falta la variable o se cargó después de compilar: cargarla y volver a desplegar. |
| `cannot connect to Postgres` | `DATABASE_URL` mal copiada (tiene que terminar en `?sslmode=require`). |
| Las fotos nuevas no suben | Falta `BLOB_READ_WRITE_TOKEN`. |
| `/admin` dice que el origen no está permitido | `NEXT_PUBLIC_SITE_URL` distinto del dominio con el que se entra (con/sin `www`). |
