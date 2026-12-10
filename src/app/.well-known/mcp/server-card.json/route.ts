import { MCP_PROTOCOL, MCP_SERVER, MCP_TOOLS } from '@/lib/agents/mcp'
import { absoluteUrl } from '@/lib/routes'

/** GET /.well-known/mcp/server-card.json — tarjeta del servidor MCP (SEP-1649). */
export const dynamic = 'force-dynamic'

export function GET(): Response {
  return Response.json(
    {
      $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
      version: '1.0',
      protocolVersion: MCP_PROTOCOL,
      serverInfo: MCP_SERVER,
      name: MCP_SERVER.name,
      title: MCP_SERVER.title,
      description:
        'Tienda de aberturas de aluminio de Pircas (Argentina): buscar productos, ver fichas con precios y medidas, categorías y datos del negocio. Solo lectura.',
      websiteUrl: absoluteUrl('/'),
      documentationUrl: absoluteUrl('/llms.txt'),
      transport: { type: 'streamable-http', endpoint: absoluteUrl('/mcp') },
      endpoints: [{ url: absoluteUrl('/mcp'), transport: 'streamable-http' }],
      capabilities: { tools: { listChanged: false } },
      authentication: { required: false, schemes: [] },
      tools: MCP_TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({
        name,
        title,
        description,
        inputSchema,
        annotations,
      })),
    },
    {
      headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' },
    },
  )
}
