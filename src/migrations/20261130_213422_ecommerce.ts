import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_products_shop_availability" AS ENUM('available', 'in_stock', 'made_to_order', 'out_of_stock');
  CREATE TYPE "public"."enum__products_v_version_shop_availability" AS ENUM('available', 'in_stock', 'made_to_order', 'out_of_stock');
  CREATE TYPE "public"."enum_orders_payment_status" AS ENUM('pending', 'paid', 'rejected', 'refunded');
  CREATE TYPE "public"."enum_orders_shipping_type" AS ENUM('pickup', 'delivery');
  CREATE TYPE "public"."enum_orders_kind" AS ENUM('order', 'quote');
  CREATE TYPE "public"."enum_orders_payment_method" AS ENUM('transfer', 'mercadopago', 'cash');
  CREATE TYPE "public"."enum_promotions_type" AS ENUM('percent', 'nxm', 'second');
  CREATE TYPE "public"."enum_promotions_scope" AS ENUM('all', 'categories', 'lines', 'products');
  CREATE TYPE "public"."enum_coupons_type" AS ENUM('percent', 'fixed', 'shipping');
  CREATE TYPE "public"."enum_shop_settings_shipping_methods_type" AS ENUM('pickup', 'delivery');
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'confirmed' BEFORE 'contacted';
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'preparing' BEFORE 'contacted';
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'ready' BEFORE 'contacted';
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'shipped' BEFORE 'contacted';
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'delivered' BEFORE 'contacted';
  ALTER TYPE "public"."enum_orders_status" ADD VALUE 'cancelled' BEFORE 'contacted';
  CREATE TABLE "promotions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"type" "enum_promotions_type" DEFAULT 'percent' NOT NULL,
  	"percent" numeric,
  	"take" numeric DEFAULT 2,
  	"pay" numeric DEFAULT 1,
  	"mix" boolean DEFAULT false,
  	"scope" "enum_promotions_scope" DEFAULT 'all' NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"label" varchar,
  	"priority" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "promotions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"product_categories_id" integer,
  	"product_lines_id" integer,
  	"products_id" integer
  );
  
  CREATE TABLE "coupons" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"type" "enum_coupons_type" DEFAULT 'percent' NOT NULL,
  	"value" numeric,
  	"min_total" numeric,
  	"usage_limit" numeric,
  	"used" numeric DEFAULT 0,
  	"enabled" boolean DEFAULT true,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shop_settings_shipping_methods" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"type" "enum_shop_settings_shipping_methods_type" DEFAULT 'delivery' NOT NULL,
  	"description" varchar,
  	"quote_later" boolean DEFAULT false,
  	"price" numeric,
  	"free_from" numeric
  );
  
  ALTER TABLE "shop_settings" ALTER COLUMN "announcement" SET DEFAULT '20% OFF pagando por transferencia · 3 cuotas sin interés';
  ALTER TABLE "shop_settings" ALTER COLUMN "thanks_message" SET DEFAULT 'Recibimos tu pedido. Te escribimos por WhatsApp o email para coordinar el pago y la entrega.';
  ALTER TABLE "products_shop_variants" ADD COLUMN "sale_price" numeric;
  ALTER TABLE "products_shop_variants" ADD COLUMN "sold_out" boolean DEFAULT false;
  ALTER TABLE "products" ADD COLUMN "shop_sale_price" numeric;
  ALTER TABLE "products" ADD COLUMN "shop_availability" "enum_products_shop_availability" DEFAULT 'available';
  ALTER TABLE "products" ADD COLUMN "shop_delivery_time" varchar;
  ALTER TABLE "_products_v_version_shop_variants" ADD COLUMN "sale_price" numeric;
  ALTER TABLE "_products_v_version_shop_variants" ADD COLUMN "sold_out" boolean DEFAULT false;
  ALTER TABLE "_products_v" ADD COLUMN "version_shop_sale_price" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_shop_availability" "enum__products_v_version_shop_availability" DEFAULT 'available';
  ALTER TABLE "_products_v" ADD COLUMN "version_shop_delivery_time" varchar;
  ALTER TABLE "orders_items" ADD COLUMN "list_price" numeric;
  ALTER TABLE "orders" ADD COLUMN "payment_status" "enum_orders_payment_status" DEFAULT 'pending' NOT NULL;
  ALTER TABLE "orders" ADD COLUMN "status_note" varchar;
  ALTER TABLE "orders" ADD COLUMN "list_total" numeric;
  ALTER TABLE "orders" ADD COLUMN "discount" numeric;
  ALTER TABLE "orders" ADD COLUMN "promo_discount" numeric;
  ALTER TABLE "orders" ADD COLUMN "coupon_discount" numeric;
  ALTER TABLE "orders" ADD COLUMN "shipping_cost" numeric;
  ALTER TABLE "orders" ADD COLUMN "customer_email" varchar;
  ALTER TABLE "orders" ADD COLUMN "customer_document" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_label" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_type" "enum_orders_shipping_type";
  ALTER TABLE "orders" ADD COLUMN "shipping_quote_later" boolean;
  ALTER TABLE "orders" ADD COLUMN "shipping_address" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_city" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_province" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_zip" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_carrier" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_tracking_code" varchar;
  ALTER TABLE "orders" ADD COLUMN "shipping_tracking_url" varchar;
  ALTER TABLE "orders" ADD COLUMN "kind" "enum_orders_kind" DEFAULT 'order' NOT NULL;
  ALTER TABLE "orders" ADD COLUMN "payment_method" "enum_orders_payment_method";
  ALTER TABLE "orders" ADD COLUMN "payment_reference" varchar;
  ALTER TABLE "orders" ADD COLUMN "promo_label" varchar;
  ALTER TABLE "orders" ADD COLUMN "coupon_code" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "promotions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "coupons_id" integer;
  ALTER TABLE "shop_settings" ADD COLUMN "delivery_time" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_enabled" boolean DEFAULT true;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_holder" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_bank" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_cbu" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_alias" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_cuit" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_instructions" varchar DEFAULT 'Transferí el total y envianos el comprobante por WhatsApp indicando tu número de pedido.';
  ALTER TABLE "shop_settings" ADD COLUMN "mercadopago_enabled" boolean DEFAULT true;
  ALTER TABLE "shop_settings" ADD COLUMN "cash_enabled" boolean DEFAULT true;
  ALTER TABLE "promotions_rels" ADD CONSTRAINT "promotions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."promotions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "promotions_rels" ADD CONSTRAINT "promotions_rels_product_categories_fk" FOREIGN KEY ("product_categories_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "promotions_rels" ADD CONSTRAINT "promotions_rels_product_lines_fk" FOREIGN KEY ("product_lines_id") REFERENCES "public"."product_lines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "promotions_rels" ADD CONSTRAINT "promotions_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shop_settings_shipping_methods" ADD CONSTRAINT "shop_settings_shipping_methods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shop_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "promotions_enabled_idx" ON "promotions" USING btree ("enabled");
  CREATE INDEX "promotions_updated_at_idx" ON "promotions" USING btree ("updated_at");
  CREATE INDEX "promotions_created_at_idx" ON "promotions" USING btree ("created_at");
  CREATE INDEX "promotions_rels_order_idx" ON "promotions_rels" USING btree ("order");
  CREATE INDEX "promotions_rels_parent_idx" ON "promotions_rels" USING btree ("parent_id");
  CREATE INDEX "promotions_rels_path_idx" ON "promotions_rels" USING btree ("path");
  CREATE INDEX "promotions_rels_product_categories_id_idx" ON "promotions_rels" USING btree ("product_categories_id");
  CREATE INDEX "promotions_rels_product_lines_id_idx" ON "promotions_rels" USING btree ("product_lines_id");
  CREATE INDEX "promotions_rels_products_id_idx" ON "promotions_rels" USING btree ("products_id");
  CREATE UNIQUE INDEX "coupons_code_idx" ON "coupons" USING btree ("code");
  CREATE INDEX "coupons_updated_at_idx" ON "coupons" USING btree ("updated_at");
  CREATE INDEX "coupons_created_at_idx" ON "coupons" USING btree ("created_at");
  CREATE INDEX "shop_settings_shipping_methods_order_idx" ON "shop_settings_shipping_methods" USING btree ("_order");
  CREATE INDEX "shop_settings_shipping_methods_parent_id_idx" ON "shop_settings_shipping_methods" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_promotions_fk" FOREIGN KEY ("promotions_id") REFERENCES "public"."promotions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_coupons_fk" FOREIGN KEY ("coupons_id") REFERENCES "public"."coupons"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "orders_payment_status_idx" ON "orders" USING btree ("payment_status");
  CREATE INDEX "orders_kind_idx" ON "orders" USING btree ("kind");
  CREATE INDEX "payload_locked_documents_rels_promotions_id_idx" ON "payload_locked_documents_rels" USING btree ("promotions_id");
  CREATE INDEX "payload_locked_documents_rels_coupons_id_idx" ON "payload_locked_documents_rels" USING btree ("coupons_id");
  -- Lo que ya estaba cargado son presupuestos: se conservan como tales (con su enlace).
  UPDATE "orders" SET "kind" = 'quote';
  -- Textos que hablaban de presupuesto pasan a los de la tienda.
  UPDATE "shop_settings" SET "announcement" =
    COALESCE("transfer_discount", 20) || '% OFF pagando por transferencia · ' ||
    COALESCE("installments", 3) || ' cuotas sin interés'
    WHERE "announcement" ILIKE '%presupuest%';
  UPDATE "shop_settings" SET "thanks_message" = 'Recibimos tu pedido. Te escribimos por WhatsApp o email para coordinar el pago y la entrega.'
    WHERE "thanks_message" ILIKE '%presupuest%' OR "thanks_message" LIKE 'Te escribimos por WhatsApp para resolver%';
  UPDATE "shop_settings" SET "buttons_card" = NULL WHERE "buttons_card" ILIKE '%presupuest%';
  UPDATE "shop_settings" SET "buttons_choose" = NULL WHERE "buttons_choose" ILIKE '%presupuest%';
  UPDATE "shop_settings" SET "buttons_add" = NULL WHERE "buttons_add" ILIKE '%presupuest%';
  UPDATE "shop_settings" SET "buttons_now" = NULL WHERE "buttons_now" ILIKE '%presupuest%';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "promotions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "promotions_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "coupons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shop_settings_shipping_methods" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "promotions" CASCADE;
  DROP TABLE "promotions_rels" CASCADE;
  DROP TABLE "coupons" CASCADE;
  DROP TABLE "shop_settings_shipping_methods" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_promotions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_coupons_fk";
  
  ALTER TABLE "orders" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'pending'::text;
  DROP TYPE "public"."enum_orders_status";
  CREATE TYPE "public"."enum_orders_status" AS ENUM('pending', 'contacted', 'won', 'lost');
  ALTER TABLE "orders" ALTER COLUMN "status" SET DEFAULT 'pending'::"public"."enum_orders_status";
  ALTER TABLE "orders" ALTER COLUMN "status" SET DATA TYPE "public"."enum_orders_status" USING "status"::"public"."enum_orders_status";
  DROP INDEX "orders_payment_status_idx";
  DROP INDEX "orders_kind_idx";
  DROP INDEX "payload_locked_documents_rels_promotions_id_idx";
  DROP INDEX "payload_locked_documents_rels_coupons_id_idx";
  ALTER TABLE "shop_settings" ALTER COLUMN "announcement" SET DEFAULT 'Presupuesto automático en el acto por WhatsApp';
  ALTER TABLE "shop_settings" ALTER COLUMN "thanks_message" SET DEFAULT 'Te escribimos por WhatsApp para resolver tus dudas, coordinar la entrega o la colocación.';
  ALTER TABLE "products_shop_variants" DROP COLUMN "sale_price";
  ALTER TABLE "products_shop_variants" DROP COLUMN "sold_out";
  ALTER TABLE "products" DROP COLUMN "shop_sale_price";
  ALTER TABLE "products" DROP COLUMN "shop_availability";
  ALTER TABLE "products" DROP COLUMN "shop_delivery_time";
  ALTER TABLE "_products_v_version_shop_variants" DROP COLUMN "sale_price";
  ALTER TABLE "_products_v_version_shop_variants" DROP COLUMN "sold_out";
  ALTER TABLE "_products_v" DROP COLUMN "version_shop_sale_price";
  ALTER TABLE "_products_v" DROP COLUMN "version_shop_availability";
  ALTER TABLE "_products_v" DROP COLUMN "version_shop_delivery_time";
  ALTER TABLE "orders_items" DROP COLUMN "list_price";
  ALTER TABLE "orders" DROP COLUMN "payment_status";
  ALTER TABLE "orders" DROP COLUMN "status_note";
  ALTER TABLE "orders" DROP COLUMN "list_total";
  ALTER TABLE "orders" DROP COLUMN "discount";
  ALTER TABLE "orders" DROP COLUMN "promo_discount";
  ALTER TABLE "orders" DROP COLUMN "coupon_discount";
  ALTER TABLE "orders" DROP COLUMN "shipping_cost";
  ALTER TABLE "orders" DROP COLUMN "customer_email";
  ALTER TABLE "orders" DROP COLUMN "customer_document";
  ALTER TABLE "orders" DROP COLUMN "shipping_label";
  ALTER TABLE "orders" DROP COLUMN "shipping_type";
  ALTER TABLE "orders" DROP COLUMN "shipping_quote_later";
  ALTER TABLE "orders" DROP COLUMN "shipping_address";
  ALTER TABLE "orders" DROP COLUMN "shipping_city";
  ALTER TABLE "orders" DROP COLUMN "shipping_province";
  ALTER TABLE "orders" DROP COLUMN "shipping_zip";
  ALTER TABLE "orders" DROP COLUMN "shipping_carrier";
  ALTER TABLE "orders" DROP COLUMN "shipping_tracking_code";
  ALTER TABLE "orders" DROP COLUMN "shipping_tracking_url";
  ALTER TABLE "orders" DROP COLUMN "kind";
  ALTER TABLE "orders" DROP COLUMN "payment_method";
  ALTER TABLE "orders" DROP COLUMN "payment_reference";
  ALTER TABLE "orders" DROP COLUMN "promo_label";
  ALTER TABLE "orders" DROP COLUMN "coupon_code";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "promotions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "coupons_id";
  ALTER TABLE "shop_settings" DROP COLUMN "delivery_time";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_enabled";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_holder";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_bank";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_cbu";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_alias";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_cuit";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_instructions";
  ALTER TABLE "shop_settings" DROP COLUMN "mercadopago_enabled";
  ALTER TABLE "shop_settings" DROP COLUMN "cash_enabled";
  DROP TYPE "public"."enum_products_shop_availability";
  DROP TYPE "public"."enum__products_v_version_shop_availability";
  DROP TYPE "public"."enum_orders_payment_status";
  DROP TYPE "public"."enum_orders_shipping_type";
  DROP TYPE "public"."enum_orders_kind";
  DROP TYPE "public"."enum_orders_payment_method";
  DROP TYPE "public"."enum_promotions_type";
  DROP TYPE "public"."enum_promotions_scope";
  DROP TYPE "public"."enum_coupons_type";
  DROP TYPE "public"."enum_shop_settings_shipping_methods_type";`)
}
