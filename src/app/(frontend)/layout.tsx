import type { Metadata, Viewport } from 'next'
import { Montserrat } from 'next/font/google'
import type { ReactNode } from 'react'

import '@/styles/globals.css'

import { AnalyticsScripts } from '@/components/analytics/AnalyticsScripts'
import { DraftModeBanner } from '@/components/layout/DraftModeBanner'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { WebMcpTools } from '@/components/agents/WebMcpTools'
import { JsonLd } from '@/components/seo/JsonLd'
import { ShopLabelsProvider } from '@/components/shop/ShopLabels'
import { isDraftMode } from '@/lib/data/client'
import { mediaVariant } from '@/lib/media'
import {
  getAnalyticsSettings,
  getSeoDefaults,
  getShopSettings,
  getSiteSettings,
} from '@/lib/data/globals'
import { getSiteUrl } from '@/lib/routes'
import { resolveShopLabels } from '@/lib/shop/labels'
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo/jsonld'

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  display: 'swap',
  variable: '--font-montserrat',
})

/**
 * Las páginas se renderizan en el servidor en cada request, leyendo el CMS a través
 * de la caché de datos etiquetada (ver lib/data/client.ts): el HTML siempre refleja lo
 * último publicado sin rebuild y el build no necesita acceso a la base de datos.
 */
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const [seo, settings, analytics] = await Promise.all([
    getSeoDefaults(),
    getSiteSettings(),
    getAnalyticsSettings(),
  ])
  // Tamaños sin recorte antes que el original (por si el original quedó dañado).
  const favicon =
    mediaVariant(settings.favicon, ['mobile', 'tablet', 'desktop', 'original'])?.url ?? null
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: seo.defaultTitle, template: seo.titleTemplate || `%s | ${seo.siteName}` },
    description: seo.defaultDescription,
    applicationName: seo.siteName,
    formatDetection: { telephone: false },
    // El favicon del panel (Datos del negocio → Marca) o el de la marca. No usar los archivos
    // app/icon.png / app/apple-icon.png: tienen prioridad sobre esto y anulaban el del panel.
    icons: favicon
      ? { icon: favicon, apple: favicon }
      : {
          icon: { url: '/brand/icon.png', type: 'image/png', sizes: '64x64' },
          apple: { url: '/brand/apple-icon.png', type: 'image/png', sizes: '180x180' },
        },
    robots: seo.noindexSite ? { index: false, follow: false } : undefined,
    // Verificación de Google Search Console / Merchant Center (Configuración → Analítica).
    verification: analytics.googleSiteVerification
      ? { google: analytics.googleSiteVerification }
      : undefined,
  }
}

export const viewport: Viewport = {
  themeColor: '#57585a',
  width: 'device-width',
  initialScale: 1,
}

export default async function FrontendLayout({ children }: { children: ReactNode }) {
  const [settings, seo, draft, shop] = await Promise.all([
    getSiteSettings(),
    getSeoDefaults(),
    isDraftMode(),
    getShopSettings(),
  ])
  // Textos de los botones de la tienda: los del panel, o los originales si están vacíos.
  const labels = resolveShopLabels(shop?.buttons)

  return (
    <html lang="es-AR" className={montserrat.variable}>
      {/* Datos de la empresa al principio del documento: agentes y lectores que cortan por
          tamaño los encuentran sin recorrer toda la página. */}
      <head>
        <JsonLd data={[organizationJsonLd(settings, seo), websiteJsonLd(seo)]} />
      </head>
      <body>
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-ink focus:px-4 focus:py-3 focus:text-white"
        >
          Saltar al contenido
        </a>
        {draft && <DraftModeBanner />}
        <SiteHeader />
        <main id="contenido" className="min-h-[60vh]">
          <ShopLabelsProvider labels={labels}>{children}</ShopLabelsProvider>
        </main>
        <SiteFooter />
        <AnalyticsScripts />
        <WebMcpTools />
      </body>
    </html>
  )
}
