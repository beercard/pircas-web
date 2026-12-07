import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "_products_v_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "media" ADD COLUMN "import_key" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "discount_on_transfer" boolean DEFAULT false;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_rels_products_id_idx" ON "products_rels" USING btree ("products_id");
  CREATE INDEX "_products_v_rels_products_id_idx" ON "_products_v_rels" USING btree ("products_id");
  CREATE INDEX "media_import_key_idx" ON "media" USING btree ("import_key");`)

  // --- Datos (indicaciones de la tienda por medida, 7/12/2026) ---------------------------
  // Precio de lista = 3 cuotas; en efectivo, 10 % menos (la transferencia, por ahora, no).
  await db.execute(sql`
    UPDATE "shop_settings" SET "transfer_discount" = 10;
    UPDATE "shop_settings"
      SET "announcement" = '10% OFF pagando en efectivo · 3 cuotas sin interés'
      WHERE "announcement" ILIKE '%transferencia%';
  `)
  // Promocionales de menos del 10 % del precio: errores de tipeo ("100% OFF" a $106).
  await db.execute(sql`
    UPDATE "products_shop_variants" SET "sale_price" = NULL
      WHERE "sale_price" IS NOT NULL AND "sale_price" < "price" * 0.1;
    UPDATE "_products_v_version_shop_variants" SET "sale_price" = NULL
      WHERE "sale_price" IS NOT NULL AND "sale_price" < "price" * 0.1;
    UPDATE "products" SET "shop_sale_price" = NULL
      WHERE "shop_sale_price" IS NOT NULL AND "shop_sale_price" < "shop_price" * 0.1;
    UPDATE "_products_v" SET "version_shop_sale_price" = NULL
      WHERE "version_shop_sale_price" IS NOT NULL
        AND "version_shop_sale_price" < "version_shop_price" * 0.1;
  `)
  // "Puertas" pasa a llamarse "Puertas exteriores" (se conserva la dirección /…?categoria=puertas).
  await db.execute(sql`
    UPDATE "product_categories" SET "name" = 'Puertas exteriores' WHERE "slug" = 'puertas';
    UPDATE "_product_categories_v" SET "version_name" = 'Puertas exteriores'
      WHERE "version_slug" = 'puertas';
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products_rels" DROP CONSTRAINT "products_rels_products_fk";
  
  ALTER TABLE "_products_v_rels" DROP CONSTRAINT "_products_v_rels_products_fk";
  
  DROP INDEX "products_rels_products_id_idx";
  DROP INDEX "_products_v_rels_products_id_idx";
  DROP INDEX "media_import_key_idx";
  ALTER TABLE "products_rels" DROP COLUMN "products_id";
  ALTER TABLE "_products_v_rels" DROP COLUMN "products_id";
  ALTER TABLE "media" DROP COLUMN "import_key";
  ALTER TABLE "shop_settings" DROP COLUMN "discount_on_transfer";`)
}
