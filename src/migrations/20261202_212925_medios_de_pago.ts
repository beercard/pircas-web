import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "payments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"mercadopago_enabled" boolean DEFAULT true,
  	"mercadopago_access_token" varchar,
  	"mercadopago_public_key" varchar,
  	"transfer_enabled" boolean DEFAULT true,
  	"transfer_holder" varchar,
  	"transfer_bank" varchar,
  	"transfer_cbu" varchar,
  	"transfer_alias" varchar,
  	"transfer_cuit" varchar,
  	"transfer_instructions" varchar DEFAULT 'Transferí el total y envianos el comprobante por WhatsApp indicando tu número de pedido.',
  	"cash_enabled" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );

  -- Los datos de transferencia y los medios activos pasan a "Medios de pago" tal como estaban.
  INSERT INTO "payments" (transfer_enabled, transfer_holder, transfer_bank, transfer_cbu, transfer_alias, transfer_cuit, transfer_instructions, mercadopago_enabled, cash_enabled, updated_at, created_at)
  SELECT transfer_enabled, transfer_holder, transfer_bank, transfer_cbu, transfer_alias, transfer_cuit, transfer_instructions, mercadopago_enabled, cash_enabled, now(), now() FROM "shop_settings" ORDER BY id LIMIT 1;

  ALTER TABLE "shop_settings" DROP COLUMN "transfer_enabled";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_holder";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_bank";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_cbu";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_alias";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_cuit";
  ALTER TABLE "shop_settings" DROP COLUMN "transfer_instructions";
  ALTER TABLE "shop_settings" DROP COLUMN "mercadopago_enabled";
  ALTER TABLE "shop_settings" DROP COLUMN "cash_enabled";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
     ALTER TABLE "shop_settings" ADD COLUMN "transfer_enabled" boolean DEFAULT true;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_holder" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_bank" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_cbu" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_alias" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_cuit" varchar;
  ALTER TABLE "shop_settings" ADD COLUMN "transfer_instructions" varchar DEFAULT 'Transferí el total y envianos el comprobante por WhatsApp indicando tu número de pedido.';
  ALTER TABLE "shop_settings" ADD COLUMN "mercadopago_enabled" boolean DEFAULT true;
  ALTER TABLE "shop_settings" ADD COLUMN "cash_enabled" boolean DEFAULT true;
  UPDATE "shop_settings" s SET (transfer_enabled, transfer_holder, transfer_bank, transfer_cbu, transfer_alias, transfer_cuit, transfer_instructions, mercadopago_enabled, cash_enabled) = (SELECT transfer_enabled, transfer_holder, transfer_bank, transfer_cbu, transfer_alias, transfer_cuit, transfer_instructions, mercadopago_enabled, cash_enabled FROM "payments" ORDER BY id LIMIT 1)
  WHERE EXISTS (SELECT 1 FROM "payments");
  DROP TABLE "payments" CASCADE;`)
}
