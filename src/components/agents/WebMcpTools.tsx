'use client'

import { useEffect } from 'react'

import { TOOL_DEFS } from '@/lib/agents/tool-defs'

/**
 * WebMCP: registra herramientas para agentes de IA que corren en el navegador
 * (navigator.modelContext). Son las mismas del servidor MCP del sitio (/mcp): buscar
 * productos, ver un producto, categorías y datos del negocio. Solo lectura.
 */

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean }
type ModelContextTool = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  annotations?: Record<string, unknown>
  execute: (input: Record<string, unknown>) => Promise<ToolResult>
}
type ModelContext = {
  registerTool?: (tool: ModelContextTool) => unknown
  unregisterTool?: (name: string) => unknown
}

async function rpc(method: string, params: Record<string, unknown> = {}) {
  const res = await fetch('/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
  })
  const json = (await res.json()) as { result?: unknown; error?: { message: string } }
  if (json.error) throw new Error(json.error.message)
  return json.result
}

export function WebMcpTools() {
  useEffect(() => {
    const mc = (navigator as Navigator & { modelContext?: ModelContext }).modelContext
    if (!mc?.registerTool) return
    const registered: string[] = []
    for (const t of TOOL_DEFS) {
      try {
        mc.registerTool({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: t.annotations,
          execute: async (input) => {
            try {
              return (await rpc('tools/call', {
                name: t.name,
                arguments: input ?? {},
              })) as ToolResult
            } catch (err) {
              return {
                content: [{ type: 'text', text: err instanceof Error ? err.message : 'Error.' }],
                isError: true,
              }
            }
          },
        })
        registered.push(t.name)
      } catch {
        // Ya registrada (otra pestaña o recarga parcial): se sigue con las demás.
      }
    }
    return () => {
      for (const name of registered) mc.unregisterTool?.(name)
    }
  }, [])
  return null
}
