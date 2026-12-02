import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shop_settings" ALTER COLUMN "vat_percent" SET DEFAULT 0;
  -- Los precios del panel son finales (IVA incluido): ya no se suma IVA.
  UPDATE "shop_settings" SET "vat_percent" = 0;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shop_settings" ALTER COLUMN "vat_percent" SET DEFAULT 21;`)
}
