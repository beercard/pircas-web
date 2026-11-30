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
  output: 'standalone',
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [375, 414, 640, 768, 1024, 1280, 1440, 1920],
    imageSizes: [64, 128, 256, 384],
    localPatterns: [{ pathname: '/api/media/file/**' }, { pathname: '/brand/**' }],
    // Medios en Vercel Blob (producción en Vercel).
    remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async redirects() {
    // Temporales: las rutas cortas pueden cambiar y los navegadores no deben memorizarlas.
    return [
      { source: '/carrito', destination: '/mi-carrito', permanent: false },
      { source: '/checkout', destination: '/finalizar-compra', permanent: false },
      { source: '/presupuesto', destination: '/mi-carrito', permanent: false },
      { source: '/pedido/:number', destination: '/compra/:number', permanent: false },
      { source: '/seguimiento', destination: '/mi-pedido', permanent: false },
      // Los pedidos de medida especial van por WhatsApp desde cada producto.
      { source: '/cotizador', destination: '/tienda', permanent: false },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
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
