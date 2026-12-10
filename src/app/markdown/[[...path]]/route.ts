import type { NextRequest } from 'next/server'

import { catalogMarkdown, homeMarkdown, productMarkdown } from '@/lib/agents/catalog'

/**
 * Versión Markdown de las páginas principales. El proxy (src/proxy.ts) reescribe acá los
 * pedidos con `Accept: text/markdown`: /, /tienda, /productos y /productos/<slug>.
 * Cuesta muchos menos tokens que el HTML a los agentes de IA.
 */
export const dynamic = 'force-dynamic'

const md = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      'Cache-Control': 'public, max-age=0, s-maxage=600',
      'X-Robots-Tag': 'noindex',
    },
  })

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> },
): Promise<Response> {
  const [section, slug, ...rest] = (await params).path ?? []
  if (!section) return md(await homeMarkdown())
  if ((section === 'tienda' || section === 'productos') && !slug)
    return md(await catalogMarkdown(req.nextUrl.searchParams.get('categoria') ?? undefined))
  if (section === 'productos' && slug && !rest.length) {
    const body = await productMarkdown(slug)
    if (body) return md(body)
  }
  return md('# Página no encontrada\n', 404)
}
