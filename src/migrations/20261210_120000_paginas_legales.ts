import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Páginas legales: Términos y condiciones (con el Botón de arrepentimiento, obligatorio en
 * tiendas online — Res. 424/2020) y Privacidad (Ley 25.326), y sus enlaces en el pie de página.
 * Solo crea lo que falta (no pisa páginas ni enlaces ya cargados). Los textos se editan en
 * Contenido → Páginas.
 */

type Block = { type: 'h' | 'p'; text: string }

const text = (t: string) => ({
  type: 'text',
  text: t,
  format: 0,
  version: 1,
  detail: 0,
  mode: 'normal',
  style: '',
})

function lexical(blocks: Block[]) {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: blocks.map((b) =>
        b.type === 'h'
          ? {
              type: 'heading',
              tag: 'h3',
              format: '',
              indent: 0,
              version: 1,
              direction: 'ltr',
              children: [text(b.text)],
            }
          : {
              type: 'paragraph',
              format: '',
              indent: 0,
              version: 1,
              direction: 'ltr',
              textFormat: 0,
              textStyle: '',
              children: [text(b.text)],
            },
      ),
    },
  }
}

const h = (t: string): Block => ({ type: 'h', text: t })
const p = (t: string): Block => ({ type: 'p', text: t })

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const log = (m: string) => payload.logger.info(`paginas_legales: ${m}`)
  try {
    const s = await payload.findGlobal({ slug: 'site-settings', depth: 0, req, overrideAccess: true })
    const name = s.legalName || s.brandName || 'Pircas Aberturas'
    const brand = s.brandName || 'Pircas Aberturas'
    const a = s.address
    const address = a?.street ? [a.street, a.city, a.region].filter(Boolean).join(', ') : null
    const contact = [
      s.email && `email ${s.email}`,
      s.whatsapp?.number && `WhatsApp +${s.whatsapp.number}`,
      s.phone && `teléfono ${s.phone}`,
    ]
      .filter(Boolean)
      .join(', ')
    const where = contact || 'los datos de la página de Contacto'

    const terms: Block[] = [
      p(
        `Estas condiciones rigen las compras en la tienda online de ${brand}. Al confirmar un pedido aceptás estos términos. Última actualización: 10 de diciembre de 2026.`,
      ),
      h('Quiénes somos'),
      p(
        `${name}${address ? `, con domicilio en ${address}` : ''}. Para cualquier consulta podés escribirnos a ${where}, o usar la página de Contacto.`,
      ),
      h('Precios y formas de pago'),
      p(
        'Los precios están en pesos argentinos y son finales, con IVA incluido. Pueden cambiar sin aviso previo; vale el precio publicado al momento de confirmar el pedido. El descuento por pago en efectivo y las cuotas sin interés con tarjeta son los que se informan en la tienda para cada producto.',
      ),
      p(
        'Medios de pago: tarjeta y Mercado Pago, transferencia bancaria o efectivo al retirar, según lo que se ofrezca al finalizar la compra.',
      ),
      h('Productos y medidas'),
      p(
        'Las medidas se expresan en metros, ancho por alto. Las fotos son ilustrativas. Los productos marcados "A pedido" se fabrican después de confirmada la compra; el plazo de entrega se informa al confirmar el pedido. Las medidas especiales se cotizan por presupuesto.',
      ),
      h('Entrega e instalación'),
      p(
        'Podés retirar tu pedido sin cargo en nuestro taller. Los envíos se coordinan y su costo depende de la localidad. La instalación se cotiza aparte, en la zona de cobertura.',
      ),
      h('Garantía'),
      p(
        'Nuestros productos tienen la garantía legal que establece la Ley 24.240 de Defensa del Consumidor. Si un producto tiene un defecto de fabricación, escribinos con el número de pedido y fotos del problema.',
      ),
      h('Botón de arrepentimiento'),
      p(
        `Podés arrepentirte de una compra hecha por internet dentro de los 10 días corridos desde que recibiste el producto o desde la compra, lo que ocurra último, sin dar motivos y sin costo (art. 34 de la Ley 24.240 y art. 1110 del Código Civil y Comercial). Para hacerlo, escribinos a ${where} indicando tu nombre y el número de pedido. Te enviamos un código de trámite dentro de las 24 horas.`,
      ),
      p(
        'El producto se devuelve en las mismas condiciones en que se recibió y te reintegramos lo pagado por el mismo medio. No aplica a productos fabricados a medida o según especificaciones del cliente (art. 1116 del Código Civil y Comercial).',
      ),
      h('Datos personales'),
      p('Cómo usamos y protegemos tus datos se explica en la página de Privacidad.'),
      h('Defensa del consumidor'),
      p(
        'Si tenés un reclamo que no pudimos resolver, podés presentarlo en la Ventanilla Única Federal de Defensa del Consumidor: https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario',
      ),
      h('Ley aplicable'),
      p('Estas condiciones se rigen por las leyes de la República Argentina.'),
    ]

    const privacy: Block[] = [
      p(
        `En ${brand} cuidamos tus datos personales según la Ley 25.326 de Protección de Datos Personales. Última actualización: 10 de diciembre de 2026.`,
      ),
      h('Qué datos usamos'),
      p(
        'Los que nos das al hacer una compra, pedir un presupuesto o escribirnos: nombre, teléfono, email, dirección de entrega y los datos del pedido. No guardamos los datos de tu tarjeta: el pago lo procesa Mercado Pago.',
      ),
      h('Para qué'),
      p(
        'Para gestionar tus pedidos y consultas, coordinar la entrega o la instalación y avisarte el estado de tu compra. No vendemos ni cedemos tus datos.',
      ),
      h('Con quién los compartimos'),
      p(
        'Solo con quienes nos ayudan a darte el servicio: el procesador de pagos, la empresa de envíos que corresponda y nuestros proveedores de alojamiento web y correo.',
      ),
      h('Cookies y medición'),
      p(
        'El sitio usa cookies propias para el carrito y, si están activadas, herramientas de medición (como Google Analytics o el píxel de Meta) para conocer cómo se usa el sitio y mejorar los anuncios.',
      ),
      h('Tus derechos'),
      p(
        `Podés pedir acceder, corregir o eliminar tus datos escribiéndonos a ${where}. El acceso es gratuito cada seis meses, salvo un interés legítimo que justifique hacerlo antes (art. 14, inc. 3 de la Ley 25.326).`,
      ),
      p(
        'La Agencia de Acceso a la Información Pública, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.',
      ),
    ]

    const pages = [
      {
        slug: 'terminos-y-condiciones',
        title: 'Términos y condiciones',
        subtitle: 'Condiciones de compra, entregas, garantía y botón de arrepentimiento.',
        body: terms,
      },
      {
        slug: 'privacidad',
        title: 'Política de privacidad',
        subtitle: 'Qué datos usamos, para qué y cómo ejercer tus derechos.',
        body: privacy,
      },
    ]
    for (const page of pages) {
      const { totalDocs } = await payload.count({
        collection: 'pages',
        where: { slug: { equals: page.slug } },
        req,
        overrideAccess: true,
      })
      if (totalDocs) {
        log(`"${page.slug}" ya existe, no se toca`)
        continue
      }
      await payload.create({
        collection: 'pages',
        data: {
          title: page.title,
          slug: page.slug,
          hideFooterCta: true,
          _status: 'published',
          layout: [
            {
              blockType: 'hero',
              variant: 'intro',
              showBreadcrumbs: true,
              title: page.title,
              subtitle: page.subtitle,
            },
            { blockType: 'richText', content: lexical(page.body) },
          ],
        } as never,
        req,
        overrideAccess: true,
        context: { disableRevalidate: true },
      })
      log(`creada /${page.slug}`)
    }

    const footer = await payload.findGlobal({ slug: 'footer', depth: 0, req, overrideAccess: true })
    if (!footer.legalLinks?.length) {
      const link = (label: string, url: string) => ({ link: { type: 'custom' as const, label, url } })
      await payload.updateGlobal({
        slug: 'footer',
        data: {
          legalLinks: [
            link('Nosotros', '/nosotros'),
            link('Términos y condiciones', '/terminos-y-condiciones'),
            link('Privacidad', '/privacidad'),
            link('Botón de arrepentimiento', '/terminos-y-condiciones#boton-de-arrepentimiento'),
          ],
        },
        req,
        overrideAccess: true,
        context: { disableRevalidate: true },
      })
      log('enlaces legales agregados al pie de página')
    }
  } catch (err) {
    payload.logger.error({ err }, 'paginas_legales: no se completó')
  }
}

export async function down(_args: MigrateDownArgs): Promise<void> {}
