import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'

import { ImportForm } from './ImportForm'

/** Pantalla "Importar planilla": sube el Excel de productos y lo carga en la tienda. */
export async function ImportView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const { payload, user } = req
  if (!user) redirect(`${payload.config.routes.admin}/login`)

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={user}
      visibleEntities={{
        collections: visibleEntities?.collections,
        globals: visibleEntities?.globals,
      }}
      viewActions={[]}
    >
      <Gutter className="pp pi">
        <h1>Importar planilla de productos</h1>
        <p className="pp__lead">
          Subí el Excel de <strong>Carga de productos</strong> (una fila por producto). Se reconocen
          las columnas por su título: Código, Categoría, Subcategoría, Producto, Variante,
          Disponibilidad, Precio lista, Precio efectivo, Mosquitero, Reja, Precio con DVH, Foto,
          ¿Hay foto?, Descripción y Productos afines. Antes de guardar vas a ver qué cambia.
        </p>
        <ImportForm apiRoute={payload.config.routes.api} adminRoute={payload.config.routes.admin} />
        <details className="pi__help">
          <summary>Cómo funciona</summary>
          <ul>
            <li>
              Cada producto se reconoce por el <strong>Código</strong>: si ya existe se actualiza
              (nombre, categoría, precios, opcionales, disponibilidad y descripción); si no, se
              crea.
            </li>
            <li>
              Las categorías y subcategorías nuevas se crean solas. La medida sale del nombre (ancho
              x alto).
            </li>
            <li>
              Variante: “Derecha / Izquierda” = mano de apertura; “Vidrio simple / DVH” = el DVH usa
              el “Precio con DVH”; “Blanca” = único color.
            </li>
            <li>
              Mosquitero y Reja: se ofrecen como casillas en la ficha con su precio. Celda vacía =
              no se ofrece.
            </li>
            <li>
              Fotos: se usan las fotos de “Fotos y archivos” cuyo nombre (o el campo “Nombre en la
              planilla”) coincide con la columna Foto, por ejemplo{' '}
              <code>ventana-corrediza-blanca.jpg</code> como principal y{' '}
              <code>ventana-corrediza-blanca-2.jpg</code> para la galería. Si el producto ya tiene
              fotos, se conservan salvo que marques “Reemplazar fotos”.
            </li>
            <li>
              Sin descripción en la planilla, se conserva la que tenga el producto. Sin precio (“A
              definir”), el producto se carga pero no se vende.
            </li>
            <li>
              Los productos que se sacan de la tienda quedan como borrador: se pueden volver a
              publicar desde “Todos los productos”.
            </li>
          </ul>
        </details>
      </Gutter>
    </DefaultTemplate>
  )
}
