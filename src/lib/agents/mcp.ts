/**
 * Servidor MCP de solo lectura (Model Context Protocol, transporte HTTP sin estado):
 * los agentes de IA pueden buscar productos, ver fichas y precios, listar categorías y leer los
 * datos del negocio. No compra ni modifica nada. Lo usan /mcp y las herramientas WebMCP.
 */
import { businessInfo, listCategories, productDetail, searchProducts } from './catalog'
import { TOOL_DEFS, type ToolDef } from './tool-defs'

export const MCP_SERVER = { name: 'pircas-aberturas', title: 'Pircas Aberturas', version: '1.0.0' }
export const MCP_PROTOCOL = '2025-06-18'

export type McpTool = ToolDef & { run: (args: Record<string, unknown>) => Promise<unknown> }

const str = (v: unknown) => (typeof v === 'string' ? v : undefined)

const RUNNERS: Record<string, McpTool['run']> = {
  search_products: (a) =>
    searchProducts(str(a.query) ?? '', {
      category: str(a.category),
      limit: typeof a.limit === 'number' ? a.limit : 10,
    }),
  get_product: async (a) => {
    const slug = (str(a.slug) ?? '').replace(/^.*\/productos\//, '').replace(/[?#].*$/, '')
    return (
      (await productDetail(slug)) ?? {
        error: `No hay un producto a la venta con el slug "${slug}".`,
      }
    )
  },
  list_categories: () => listCategories(),
  get_business_info: () => businessInfo(),
}

export const MCP_TOOLS: McpTool[] = TOOL_DEFS.map((d) => ({ ...d, run: RUNNERS[d.name] }))

type RpcRequest = {
  jsonrpc?: string
  id?: string | number | null
  method?: string
  params?: Record<string, unknown>
}

const ok = (id: RpcRequest['id'], result: unknown) => ({ jsonrpc: '2.0', id: id ?? null, result })
const fail = (id: RpcRequest['id'], code: number, message: string) => ({
  jsonrpc: '2.0',
  id: id ?? null,
  error: { code, message },
})

/** Atiende un mensaje JSON-RPC. Devuelve null para las notificaciones (sin respuesta). */
export async function handleRpc(msg: RpcRequest): Promise<Record<string, unknown> | null> {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string')
    return fail(msg?.id, -32600, 'Pedido JSON-RPC inválido.')
  const isNotification = msg.id === undefined
  switch (msg.method) {
    case 'initialize':
      return ok(msg.id, {
        protocolVersion: MCP_PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: MCP_SERVER,
        instructions:
          'Tienda de aberturas de aluminio de Pircas (Coronda, Santa Fe, Argentina). Precios en pesos argentinos, finales con IVA. Para comprar, mandá a la persona al link del producto.',
      })
    case 'ping':
      return ok(msg.id, {})
    case 'tools/list':
      return ok(msg.id, {
        tools: MCP_TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({
          name,
          title,
          description,
          inputSchema,
          annotations,
        })),
      })
    case 'tools/call': {
      const tool = MCP_TOOLS.find((t) => t.name === msg.params?.name)
      if (!tool) return fail(msg.id, -32602, `Herramienta desconocida: ${String(msg.params?.name)}`)
      try {
        const data = await tool.run((msg.params?.arguments as Record<string, unknown>) ?? {})
        return ok(msg.id, {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: Array.isArray(data) ? { items: data } : data,
          isError: Boolean(data && typeof data === 'object' && 'error' in data),
        })
      } catch {
        return ok(msg.id, { content: [{ type: 'text', text: 'Error interno.' }], isError: true })
      }
    }
    default:
      return isNotification ? null : fail(msg.id, -32601, `Método no soportado: ${msg.method}`)
  }
}
