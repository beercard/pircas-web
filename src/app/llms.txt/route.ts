import { llmsTxt } from '@/lib/agents/catalog'

/** GET /llms.txt — resumen del sitio para modelos de lenguaje (llmstxt.org). */
export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  return new Response(await llmsTxt(), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600',
    },
  })
}
