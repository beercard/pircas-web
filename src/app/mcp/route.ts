import { handleRpc, MCP_PROTOCOL } from '@/lib/agents/mcp'
import { clientIp, createRateLimiter } from '@/lib/forms/rate-limit'

/**
 * POST /mcp — servidor MCP de solo lectura (transporte Streamable HTTP, sin estado ni SSE).
 * Tarjeta: /.well-known/mcp/server-card.json
 */
export const dynamic = 'force-dynamic'

const limiter = createRateLimiter({ limit: 300, windowMs: 10 * 60 * 1000 })
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id',
}

export async function POST(req: Request): Promise<Response> {
  if (!limiter.check(`mcp:${clientIp(req.headers)}`).allowed)
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Demasiados pedidos.' } },
      { status: 429, headers: CORS },
    )
  const body = await req.json().catch(() => undefined)
  if (body === undefined)
    return Response.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido.' } },
      { status: 400, headers: CORS },
    )
  const headers = { ...CORS, 'MCP-Protocol-Version': MCP_PROTOCOL, 'Cache-Control': 'no-store' }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map(handleRpc))).filter(Boolean)
    return out.length
      ? Response.json(out, { headers })
      : new Response(null, { status: 202, headers })
  }
  const res = await handleRpc(body)
  return res ? Response.json(res, { headers }) : new Response(null, { status: 202, headers })
}

export function GET(): Response {
  // Sin canal de eventos (SSE): el servidor solo responde pedidos.
  return new Response('Usá POST con JSON-RPC (Model Context Protocol).', {
    status: 405,
    headers: { ...CORS, Allow: 'POST, OPTIONS' },
  })
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS })
}
