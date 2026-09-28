import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Spec 014: la prenda se aparta (baja el stock) solo cuando se confirma el pago.
 * Además del esquema, convierte los datos de las reglas anteriores, en las que
 * el stock se descontaba al crear el pedido.
 */
export class OrderReservationRules1790555399490 implements MigrationInterface {
    name = 'OrderReservationRules1790555399490'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "payments" ADD "admin_note" character varying(500)`);
        await queryRunner.query(`ALTER TABLE "payments" ADD "refunded_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "stock_reserved" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`CREATE TYPE "public"."orders_cancellation_reason_enum" AS ENUM('ADMIN_CANCELLED', 'PAYMENT_REJECTED', 'OUT_OF_STOCK', 'EXPIRED_UNPAID')`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "cancellation_reason" "public"."orders_cancellation_reason_enum"`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "cancellation_note" character varying(500)`);
        await queryRunner.query(`ALTER TABLE "orders" ADD "cancelled_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TYPE "public"."payments_status_enum" RENAME TO "payments_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."payments_status_enum" AS ENUM('PENDING', 'APPROVED', 'EXPIRED', 'FAILED', 'REFUND_PENDING', 'REFUNDED')`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "status" TYPE "public"."payments_status_enum" USING "status"::"text"::"public"."payments_status_enum"`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "status" SET DEFAULT 'PENDING'`);
        await queryRunner.query(`DROP TYPE "public"."payments_status_enum_old"`);
        await queryRunner.query(`ALTER TYPE "public"."payment_events_type_enum" RENAME TO "payment_events_type_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."payment_events_type_enum" AS ENUM('CONFIRMED', 'DUPLICATE', 'NOT_APPROVED', 'UNKNOWN_REFERENCE', 'AMOUNT_MISMATCH', 'PAID_ON_CANCELLED_ORDER', 'ORDER_ALREADY_PAID', 'PAID_WITHOUT_STOCK', 'INVALID_SIGNATURE')`);
        await queryRunner.query(`ALTER TABLE "payment_events" ALTER COLUMN "type" TYPE "public"."payment_events_type_enum" USING "type"::"text"::"public"."payment_events_type_enum"`);
        await queryRunner.query(`DROP TYPE "public"."payment_events_type_enum_old"`);
        await queryRunner.query(`CREATE INDEX "IDX_orders_pending_created" ON "orders" ("created_at") WHERE "status" = 'PENDING_PAYMENT'`);
        await queryRunner.query(`CREATE INDEX "IDX_orders_open_by_user" ON "orders" ("userId") WHERE "status" IN ('PENDING_PAYMENT', 'VERIFYING_PAYMENT')`);

        // ── Datos (spec 014, "Migración OrderReservationRules") ──────────────
        // Pagados, enviados y completados: su stock ya está descontado.
        await queryRunner.query(`UPDATE "orders" SET "stock_reserved" = true WHERE "status" IN ('PAID', 'SHIPPED', 'COMPLETED')`);

        // Sin pagar y en verificación: con las reglas nuevas no retienen stock → se devuelve.
        // En un UPDATE ... RETURNING, query() devuelve [filas, afectadas].
        const [restored]: [{ name: string; qty: number }[], number] = await queryRunner.query(`
            UPDATE "products" p SET "stock" = p."stock" + s.qty
            FROM (
                SELECT oi."productId", SUM(oi."quantity")::int AS qty
                FROM "order_items" oi JOIN "orders" o ON o."id" = oi."orderId"
                WHERE o."status" IN ('PENDING_PAYMENT', 'VERIFYING_PAYMENT')
                GROUP BY oi."productId"
            ) s
            WHERE p."id" = s."productId"
            RETURNING p."name", s.qty`);
        for (const row of restored) console.log(`[migración 014] stock devuelto: ${row.name} +${row.qty}`);

        // WAITING_PROOF: no se sabe si su stock ya se devolvió (un rechazo lo
        // devolvía; un cambio manual no). Se cancelan sin tocar el stock.
        const [waiting]: [{ id: string }[], number] = await queryRunner.query(`
            UPDATE "orders" SET "status" = 'CANCELLED', "cancellation_reason" = 'ADMIN_CANCELLED',
                "cancellation_note" = 'Migración 014: revisar stock', "cancelled_at" = now()
            WHERE "status" = 'WAITING_PROOF'
            RETURNING "id"`);
        for (const row of waiting) console.warn(`[migración 014] orden ${row.id} en WAITING_PROOF cancelada: revisar su stock a mano`);

        await queryRunner.query(`ALTER TABLE "products" ADD CONSTRAINT "CHK_products_stock_non_negative" CHECK ("stock" >= 0)`);
    }

    // Revierte el esquema, NO el stock devuelto en up() (spec 014).
    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "products" DROP CONSTRAINT "CHK_products_stock_non_negative"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_orders_open_by_user"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_orders_pending_created"`);
        await queryRunner.query(`UPDATE "payment_events" SET "type" = 'PAID_ON_CANCELLED_ORDER' WHERE "type" = 'PAID_WITHOUT_STOCK'`);
        await queryRunner.query(`CREATE TYPE "public"."payment_events_type_enum_old" AS ENUM('CONFIRMED', 'DUPLICATE', 'NOT_APPROVED', 'UNKNOWN_REFERENCE', 'AMOUNT_MISMATCH', 'PAID_ON_CANCELLED_ORDER', 'ORDER_ALREADY_PAID', 'INVALID_SIGNATURE')`);
        await queryRunner.query(`ALTER TABLE "payment_events" ALTER COLUMN "type" TYPE "public"."payment_events_type_enum_old" USING "type"::"text"::"public"."payment_events_type_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."payment_events_type_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."payment_events_type_enum_old" RENAME TO "payment_events_type_enum"`);
        await queryRunner.query(`UPDATE "payments" SET "status" = 'APPROVED' WHERE "status" IN ('REFUND_PENDING', 'REFUNDED')`);
        await queryRunner.query(`CREATE TYPE "public"."payments_status_enum_old" AS ENUM('PENDING', 'APPROVED', 'EXPIRED', 'FAILED')`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "status" TYPE "public"."payments_status_enum_old" USING "status"::"text"::"public"."payments_status_enum_old"`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "status" SET DEFAULT 'PENDING'`);
        await queryRunner.query(`DROP TYPE "public"."payments_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."payments_status_enum_old" RENAME TO "payments_status_enum"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "cancelled_at"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "cancellation_note"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "cancellation_reason"`);
        await queryRunner.query(`DROP TYPE "public"."orders_cancellation_reason_enum"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "stock_reserved"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "refunded_at"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "admin_note"`);
    }

}
