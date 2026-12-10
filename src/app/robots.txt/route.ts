import { absoluteUrl, getSiteUrl } from '@/lib/routes'

/**
 * robots.txt (archivo propio para poder declarar Content-Signal, contentsignals.org):
 * se puede usar para buscadores y para que los asistentes de IA respondan con el contenido,
 * pero no para entrenar modelos. Fuera del dominio propio no se indexa nada.
 */
export const dynamic = 'force-dynamic'

const PRIVATE = [
  '/admin',
  '/api/',
  '/next/',
  '/markdown/',
  '/gracias',
  '/presupuesto',
  '/mi-carrito',
  '/finalizar-compra',
  '/compra/',
  '/mi-pedido',
  '/*?*q=',
]

export function GET(): Response {
  const isProduction =
    process.env.NODE_ENV === 'production' &&
    (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production') &&
    // *.vercel.app es la dirección técnica: solo se indexa el dominio propio.
    !/localhost|127\.0\.0\.1|staging|test|vercel\.app/.test(getSiteUrl())
  const body = isProduction
    ? [
        '# Uso del contenido: buscadores sí, respuestas de asistentes de IA sí, entrenamiento de IA no.',
        'User-Agent: *',
        'Content-Signal: search=yes, ai-input=yes, ai-train=no',
        'Allow: /',
        ...PRIVATE.map((p) => `Disallow: ${p}`),
        '',
        `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
        '',
      ]
    : ['User-Agent: *', 'Disallow: /', '']
  return new Response(body.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
