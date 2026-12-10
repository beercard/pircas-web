import * as migration_20260924_000539_initial from './20260924_000539_initial';
import * as migration_20260924_021647_vercel_blob from './20260924_021647_vercel_blob';
import * as migration_20260924_023829_remove_header_whatsapp from './20260924_023829_remove_header_whatsapp';
import * as migration_20260925_174803_audiences_projects from './20260925_174803_audiences_projects';
import * as migration_20260925_181019_separate_block_tables from './20260925_181019_separate_block_tables';
import * as migration_20260925_194517_admin_galleries_security from './20260925_194517_admin_galleries_security';
import * as migration_20261109_232113_shop from './20261109_232113_shop';
import * as migration_20261110_222803_presupuesto_quitar from './20261110_222803_presupuesto_quitar';
import * as migration_20261110_222904_presupuesto_agregar from './20261110_222904_presupuesto_agregar';
import * as migration_20261112_221447_medidas_iva from './20261112_221447_medidas_iva';
import * as migration_20261112_221933_marca_de_agua from './20261112_221933_marca_de_agua';
import * as migration_20261112_231345_proporcion_foto from './20261112_231345_proporcion_foto';
import * as migration_20261118_022540_sucursales from './20261118_022540_sucursales';
import * as migration_20261118_135430_botones_tienda from './20261118_135430_botones_tienda';
import * as migration_20261130_213422_ecommerce from './20261130_213422_ecommerce';
import * as migration_20261202_162131_precios_finales from './20261202_162131_precios_finales';
import * as migration_20261202_212925_medios_de_pago from './20261202_212925_medios_de_pago';
import * as migration_20261203_120000_reparar_fotos_vacias from './20261203_120000_reparar_fotos_vacias';
import * as migration_20261207_214851_tienda_por_medida from './20261207_214851_tienda_por_medida';
import * as migration_20261208_120000_importar_planilla from './20261208_120000_importar_planilla';
import * as migration_20261208_180000_resumen_sin_texto_propio from './20261208_180000_resumen_sin_texto_propio';
import * as migration_20261208_190000_variantes_disponibilidad from './20261208_190000_variantes_disponibilidad';
import * as migration_20261209_120000_puertas_por_modelo from './20261209_120000_puertas_por_modelo';
import * as migration_20261209_180000_descripciones_planilla from './20261209_180000_descripciones_planilla';
import * as migration_20261209_225643_google_merchant from './20261209_225643_google_merchant';
import * as migration_20261209_232033_actualizacion_payload_3_94 from './20261209_232033_actualizacion_payload_3_94';
import * as migration_20261210_120000_paginas_legales from './20261210_120000_paginas_legales';

export const migrations = [
  {
    up: migration_20260924_000539_initial.up,
    down: migration_20260924_000539_initial.down,
    name: '20260924_000539_initial',
  },
  {
    up: migration_20260924_021647_vercel_blob.up,
    down: migration_20260924_021647_vercel_blob.down,
    name: '20260924_021647_vercel_blob',
  },
  {
    up: migration_20260924_023829_remove_header_whatsapp.up,
    down: migration_20260924_023829_remove_header_whatsapp.down,
    name: '20260924_023829_remove_header_whatsapp',
  },
  {
    up: migration_20260925_174803_audiences_projects.up,
    down: migration_20260925_174803_audiences_projects.down,
    name: '20260925_174803_audiences_projects',
  },
  {
    up: migration_20260925_181019_separate_block_tables.up,
    down: migration_20260925_181019_separate_block_tables.down,
    name: '20260925_181019_separate_block_tables',
  },
  {
    up: migration_20260925_194517_admin_galleries_security.up,
    down: migration_20260925_194517_admin_galleries_security.down,
    name: '20260925_194517_admin_galleries_security',
  },
  {
    up: migration_20261109_232113_shop.up,
    down: migration_20261109_232113_shop.down,
    name: '20261109_232113_shop',
  },
  {
    up: migration_20261110_222803_presupuesto_quitar.up,
    down: migration_20261110_222803_presupuesto_quitar.down,
    name: '20261110_222803_presupuesto_quitar',
  },
  {
    up: migration_20261110_222904_presupuesto_agregar.up,
    down: migration_20261110_222904_presupuesto_agregar.down,
    name: '20261110_222904_presupuesto_agregar',
  },
  {
    up: migration_20261112_221447_medidas_iva.up,
    down: migration_20261112_221447_medidas_iva.down,
    name: '20261112_221447_medidas_iva',
  },
  {
    up: migration_20261112_221933_marca_de_agua.up,
    down: migration_20261112_221933_marca_de_agua.down,
    name: '20261112_221933_marca_de_agua',
  },
  {
    up: migration_20261112_231345_proporcion_foto.up,
    down: migration_20261112_231345_proporcion_foto.down,
    name: '20261112_231345_proporcion_foto',
  },
  {
    up: migration_20261118_022540_sucursales.up,
    down: migration_20261118_022540_sucursales.down,
    name: '20261118_022540_sucursales',
  },
  {
    up: migration_20261118_135430_botones_tienda.up,
    down: migration_20261118_135430_botones_tienda.down,
    name: '20261118_135430_botones_tienda',
  },
  {
    up: migration_20261130_213422_ecommerce.up,
    down: migration_20261130_213422_ecommerce.down,
    name: '20261130_213422_ecommerce',
  },
  {
    up: migration_20261202_162131_precios_finales.up,
    down: migration_20261202_162131_precios_finales.down,
    name: '20261202_162131_precios_finales',
  },
  {
    up: migration_20261202_212925_medios_de_pago.up,
    down: migration_20261202_212925_medios_de_pago.down,
    name: '20261202_212925_medios_de_pago',
  },
  {
    up: migration_20261203_120000_reparar_fotos_vacias.up,
    down: migration_20261203_120000_reparar_fotos_vacias.down,
    name: '20261203_120000_reparar_fotos_vacias',
  },
  {
    up: migration_20261207_214851_tienda_por_medida.up,
    down: migration_20261207_214851_tienda_por_medida.down,
    name: '20261207_214851_tienda_por_medida',
  },
  {
    up: migration_20261208_120000_importar_planilla.up,
    down: migration_20261208_120000_importar_planilla.down,
    name: '20261208_120000_importar_planilla',
  },
  {
    up: migration_20261208_180000_resumen_sin_texto_propio.up,
    down: migration_20261208_180000_resumen_sin_texto_propio.down,
    name: '20261208_180000_resumen_sin_texto_propio',
  },
  {
    up: migration_20261208_190000_variantes_disponibilidad.up,
    down: migration_20261208_190000_variantes_disponibilidad.down,
    name: '20261208_190000_variantes_disponibilidad',
  },
  {
    up: migration_20261209_120000_puertas_por_modelo.up,
    down: migration_20261209_120000_puertas_por_modelo.down,
    name: '20261209_120000_puertas_por_modelo',
  },
  {
    up: migration_20261209_180000_descripciones_planilla.up,
    down: migration_20261209_180000_descripciones_planilla.down,
    name: '20261209_180000_descripciones_planilla',
  },
  {
    up: migration_20261209_225643_google_merchant.up,
    down: migration_20261209_225643_google_merchant.down,
    name: '20261209_225643_google_merchant',
  },
  {
    up: migration_20261209_232033_actualizacion_payload_3_94.up,
    down: migration_20261209_232033_actualizacion_payload_3_94.down,
    name: '20261209_232033_actualizacion_payload_3_94'
  },
  {
    up: migration_20261210_120000_paginas_legales.up,
    down: migration_20261210_120000_paginas_legales.down,
    name: '20261210_120000_paginas_legales',
  },
];
