import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Spec 009 (Fase 1): pagos Deuna con confirmación automática.
 * - payments: status, provider, expires_at, paid_at, qr_payload, deeplink,
 *   método DEUNA e índice único (provider, external_reference).
 * - payment_events: auditoría de webhooks.
 */
export class DeunaPayments1790550158736 implements MigrationInterface {
    name = 'DeunaPayments1790550158736'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."payment_events_type_enum" AS ENUM('CONFIRMED', 'DUPLICATE', 'NOT_APPROVED', 'UNKNOWN_REFERENCE', 'AMOUNT_MISMATCH', 'PAID_ON_CANCELLED_ORDER', 'ORDER_ALREADY_PAID', 'INVALID_SIGNATURE')`);
        await queryRunner.query(`CREATE TABLE "payment_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "provider" character varying NOT NULL, "provider_reference" character varying, "type" "public"."payment_events_type_enum" NOT NULL, "payload_sanitized" jsonb, "received_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "paymentId" uuid, CONSTRAINT "PK_9f1d16fc78b33e676940a32e8b5" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."payments_status_enum" AS ENUM('PENDING', 'APPROVED', 'EXPIRED', 'FAILED')`);
        await queryRunner.query(`ALTER TABLE "payments" ADD "status" "public"."payments_status_enum" NOT NULL DEFAULT 'PENDING'`);
        // Pagos existentes (transferencias): APPROVED si su orden ya está pagada o
        // más adelante; el resto queda PENDING (default).
        await queryRunner.query(`UPDATE "payments" p SET "status" = 'APPROVED' FROM "orders" o WHERE p."orderId" = o."id" AND o."status" IN ('PAID', 'SHIPPED', 'COMPLETED')`);
        await queryRunner.query(`ALTER TABLE "payments" ADD "provider" character varying`);
        await queryRunner.query(`ALTER TABLE "payments" ADD "expires_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "payments" ADD "paid_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "payments" ADD "qr_payload" text`);
        await queryRunner.query(`ALTER TABLE "payments" ADD "deeplink" text`);
        await queryRunner.query(`ALTER TYPE "public"."payments_method_enum" RENAME TO "payments_method_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."payments_method_enum" AS ENUM('CREDIT_CARD', 'BANK_TRANSFER', 'DEUNA')`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "method" TYPE "public"."payments_method_enum" USING "method"::"text"::"public"."payments_method_enum"`);
        await queryRunner.query(`DROP TYPE "public"."payments_method_enum_old"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_payments_provider_reference" ON "payments" ("provider", "external_reference") WHERE "provider" IS NOT NULL AND "external_reference" IS NOT NULL`);
        await queryRunner.query(`ALTER TABLE "payment_events" ADD CONSTRAINT "FK_c0f8796eab0370f6dc1d8d10db2" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Si ya existen pagos con method = 'DEUNA', el cambio de tipo de abajo
        // falla a propósito: revertir no debe borrar pagos reales en silencio.
        await queryRunner.query(`ALTER TABLE "payment_events" DROP CONSTRAINT "FK_c0f8796eab0370f6dc1d8d10db2"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_payments_provider_reference"`);
        await queryRunner.query(`CREATE TYPE "public"."payments_method_enum_old" AS ENUM('CREDIT_CARD', 'BANK_TRANSFER')`);
        await queryRunner.query(`ALTER TABLE "payments" ALTER COLUMN "method" TYPE "public"."payments_method_enum_old" USING "method"::"text"::"public"."payments_method_enum_old"`);
        await queryRunner.query(`DROP TYPE "public"."payments_method_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."payments_method_enum_old" RENAME TO "payments_method_enum"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "deeplink"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "qr_payload"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "paid_at"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "expires_at"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "provider"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "status"`);
        await queryRunner.query(`DROP TYPE "public"."payments_status_enum"`);
        await queryRunner.query(`DROP TABLE "payment_events"`);
        await queryRunner.query(`DROP TYPE "public"."payment_events_type_enum"`);
    }

}
