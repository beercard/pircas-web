import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/agents/catalog', () => ({
  searchProducts: vi.fn(async () => ({ total: 1, results: [{ name: 'Puerta modelo 103' }] })),
  productDetail: vi.fn(async (slug: string) =>
    slug === 'puerta-modelo-103' ? { name: 'Puerta modelo 103' } : null,
  ),
  listCategories: vi.fn(async () => []),
  businessInfo: vi.fn(async () => ({ name: 'Pircas' })),
}))

import { handleRpc, MCP_TOOLS } from '@/lib/agents/mcp'
import { TOOL_DEFS } from '@/lib/agents/tool-defs'

describe('servidor MCP', () => {
  it('initialize y tools/list', async () => {
    const init = (await handleRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' })) as {
      result: { capabilities: unknown; serverInfo: { name: string } }
    }
    expect(init.result.serverInfo.name).toBe('pircas-aberturas')
    const list = (await handleRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })) as {
      result: { tools: { name: string }[] }
    }
    expect(list.result.tools.map((t) => t.name)).toEqual(TOOL_DEFS.map((t) => t.name))
    expect(MCP_TOOLS.every((t) => typeof t.run === 'function')).toBe(true)
  })

  it('tools/call acepta la URL completa del producto', async () => {
    const res = (await handleRpc({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'get_product',
        arguments: { slug: 'https://pircas.com.ar/productos/puerta-modelo-103?medida=x' },
      },
    })) as { result: { isError: boolean; content: { text: string }[] } }
    expect(res.result.isError).toBe(false)
    expect(res.result.content[0].text).toContain('Puerta modelo 103')
  })

  it('notificaciones sin respuesta y errores JSON-RPC', async () => {
    expect(await handleRpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull()
    expect(await handleRpc({ jsonrpc: '2.0', id: 4, method: 'nada' })).toMatchObject({
      error: { code: -32601 },
    })
    expect(
      await handleRpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'x' } }),
    ).toMatchObject({
      error: { code: -32602 },
    })
  })
})
