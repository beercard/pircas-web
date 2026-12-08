import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Indicaciones de la tienda: no agregar frases propias. Los productos que vinieron sin
 * descripción en la planilla tenían como resumen el nombre con un punto; queda vacío
 * hasta que se cargue la descripción real.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE "products" SET "short_description" = NULL
      WHERE "short_description" = "name" || '.';
    UPDATE "_products_v" SET "version_short_description" = NULL
      WHERE "version_short_description" = "version_name" || '.';`)
}

export async function down(_args: MigrateDownArgs): Promise<void> {}
