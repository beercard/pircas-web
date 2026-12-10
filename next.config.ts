import './src/lib/env-file'
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
]

const nextConfig: NextConfig = {
  // Servidor mínimo (.next/standalone): Docker y Hostinger (scripts/zip-hostinger.sh).
  // Vercel y `next start` usan la salida normal.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' as const } : {}),
  // Excel del importador: se carga tal cual en el servidor. Su lector de zip menciona un SDK de
  // Amazon opcional (no se usa) que rompe la compilación si se empaqueta.
  serverExternalPackages: ['exceljs'],
  poweredByHeader: false,
  // Título, descripción y canonical siempre en el <head> (sin "streaming metadata"): por defecto
  // Next solo se los da así a buscadores conocidos, y los agentes de IA genéricos no los veían.
  htmlLimitedBots: /.*/,
  images: {
    formats: ['image/avif', 'image/webp'],
    // Menos tamaños por foto: listas srcset más cortas (HTML más liviano para agentes).
    deviceSizes: [480, 828, 1200, 1920],
    imageSizes: [128, 256],
    localPatterns: [{ pathname: '/api/media/file/**' }, { pathname: '/brand/**' }],
    // Medios en Vercel Blob (producción en Vercel).
    remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async redirects() {
    // Temporales: las rutas cortas pueden cambiar y los navegadores no deben memorizarlas.
    return [
      // www.pircas.com.ar → pircas.com.ar (todo, panel incluido): con dos dominios el panel
      // iniciaba sesión en www pero consultaba al dominio sin www y volvía al login.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www\\.(?<domain>.+)' }],
        destination: 'https://:domain/:path*',
        permanent: true,
      },
      { source: '/carrito', destination: '/mi-carrito', permanent: false },
      { source: '/checkout', destination: '/finalizar-compra', permanent: false },
      { source: '/presupuesto', destination: '/mi-carrito', permanent: false },
      { source: '/pedido/:number', destination: '/compra/:number', permanent: false },
      { source: '/seguimiento', destination: '/mi-pedido', permanent: false },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        // RFC 8288: recursos para agentes (resumen, Markdown y servidor MCP).
        source: '/',
        headers: [
          {
            key: 'Link',
            value:
              '</llms.txt>; rel="describedby"; type="text/plain", </>; rel="alternate"; type="text/markdown", </.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json", </sitemap.xml>; rel="sitemap"; type="application/xml"',
          },
        ],
      },
      {
        // El panel nunca se indexa ni se cachea en proxies/navegadores compartidos.
        source: '/admin/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
      {
        // Uploaded SVGs must never execute scripts when opened directly.
        source: '/api/media/file/:file*.svg',
        headers: [{ key: 'Content-Security-Policy', value: "script-src 'none'; sandbox" }],
      },
    ]
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }
    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
