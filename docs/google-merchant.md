# Google Merchant Center y Google Ads

## Feed de productos

`https://pircas.com.ar/feed/google-merchant.xml` — se arma solo con los productos de la tienda
(mismos precios, disponibilidad y fotos). Cada ancho de una puerta (o vidrio simple / DVH en
Modena) es una entrada, agrupadas por producto (`item_group_id`).

- Precio: el de lista de la ficha (con IVA). Si hay oferta, `sale_price`.
- Disponibilidad: `in_stock` (los "A pedido" también; el plazo se aclara en la configuración de
  envío de Merchant Center), `out_of_stock` si la medida está marcada "Sin stock".
- Quedan afuera los productos sin precio o sin foto (Google los rechaza). La cantidad aparece en
  un comentario al principio del archivo.
- Foto: la "Foto para Google Shopping" del producto si está cargada; si no, la versión sin logo de
  la foto principal (se guarda sola al poner la marca de agua desde el 9/12/2026); si no, la foto
  principal. **Google rechaza fotos con logos superpuestos**: las fotos marcadas antes de esa
  fecha no tienen versión sin logo → cargar la foto sin logo en "Foto para Google Shopping".
- Cada link abre la ficha con esa medida elegida (`?medida=…`), para que el precio coincida.

## Pasos en Merchant Center

1. merchants.google.com → crear la cuenta con los datos del negocio (país Argentina, ARS).
2. **Verificar y reclamar el sitio** `pircas.com.ar`. Si pide etiqueta HTML: panel → Configuración
   → Analítica → "Verificación de Google" (se puede pegar la etiqueta completa).
3. **Envío y devoluciones**: configurar costos/zonas y el plazo (incluye el tiempo de fabricación
   de los productos a pedido).
4. Productos → Fuentes de datos → Agregar → **Archivo programado** → URL del feed → frecuencia
   diaria.
5. Revisar "Diagnóstico" a las 24 h y corregir lo que marque.

## Google Ads

- Vincular Merchant Center con Google Ads (Merchant Center → Configuración → Cuentas vinculadas).
- Conversiones: cargar el ID de GA4 (y opcionalmente Google Ads `AW-…`) en panel → Configuración →
  Analítica. El sitio envía los eventos de comercio de GA4 (`view_item`, `add_to_cart`,
  `begin_checkout`, `purchase` con valor y número de pedido). En Google Ads → Conversiones →
  importar `purchase` desde GA4.
- Campaña recomendada para empezar: **Performance Max** con la fuente de Merchant Center.
