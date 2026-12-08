import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_products_shop_variants_availability" AS ENUM('in_stock', 'made_to_order');
  CREATE TYPE "public"."enum__products_v_version_shop_variants_availability" AS ENUM('in_stock', 'made_to_order');
  ALTER TABLE "products_shop_variants" ADD COLUMN "availability" "enum_products_shop_variants_availability";
  ALTER TABLE "_products_v_version_shop_variants" ADD COLUMN "availability" "enum__products_v_version_shop_variants_availability";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products_shop_variants" DROP COLUMN "availability";
  ALTER TABLE "_products_v_version_shop_variants" DROP COLUMN "availability";
  DROP TYPE "public"."enum_products_shop_variants_availability";
  DROP TYPE "public"."enum__products_v_version_shop_variants_availability";`)
}
