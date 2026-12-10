/**
 * Herramientas para agentes de IA (sin dependencias de servidor): las usan el servidor MCP
 * (/mcp, src/lib/agents/mcp.ts) y las herramientas WebMCP del navegador.
 */
export type ToolDef = {
  name: string
  title: string
  description: string
  inputSchema: Record<string, unknown>
  annotations: { readOnlyHint: true; openWorldHint: false }
}

const readOnly = { readOnlyHint: true, openWorldHint: false } as const

export const TOOL_DEFS: ToolDef[] = [
  {
    name: 'search_products',
    title: 'Buscar productos',
    description:
      'Busca aberturas de aluminio en la tienda de Pircas (ventanas, puertas, puerta balcón, portones, mamparas…). Devuelve nombre, link, precio de lista, precio en efectivo, cuotas, medida y disponibilidad. Sin texto devuelve los primeros productos.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Qué buscar, ej. "ventana corrediza 1,50" o "puerta ciega".',
        },
        category: {
          type: 'string',
          description: 'Opcional: categoría, ej. "Ventanas" o "Puertas exteriores".',
        },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    annotations: readOnly,
  },
  {
    name: 'get_product',
    title: 'Ver un producto',
    description:
      'Ficha completa de un producto: descripción, todas las medidas con su precio y disponibilidad, opciones (mano de apertura, vidrio) y opcionales (mosquitero, reja). Recibe el slug: el final de la URL del producto.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description:
            'Ej. "puerta-modelo-103" (de https://pircas.com.ar/productos/puerta-modelo-103).',
        },
      },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: readOnly,
  },
  {
    name: 'list_categories',
    title: 'Categorías',
    description: 'Categorías y subcategorías de la tienda con la cantidad de productos y su link.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: readOnly,
  },
  {
    name: 'get_business_info',
    title: 'Datos del negocio',
    description:
      'Datos de Pircas Aberturas: dirección, sucursales, teléfono, WhatsApp, email, horarios, zona de instalación, formas de pago y links a las páginas principales (contacto, presupuesto, términos).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: readOnly,
  },
]
