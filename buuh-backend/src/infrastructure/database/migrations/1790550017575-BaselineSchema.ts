import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Línea base del esquema (spec 009). Hasta 2026-09 la base se creaba con
 * `synchronize`, sin migraciones. Esta migración reproduce ese esquema para
 * bases NUEVAS (ej. Railway) y no hace nada en bases que ya lo tienen: así
 * todas quedan en el mismo punto antes de las migraciones siguientes.
 */
export class BaselineSchema1790550017575 implements MigrationInterface {
    name = 'BaselineSchema1790550017575'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Base creada antes con synchronize: el esquema ya existe.
        if (await queryRunner.hasTable('users')) return;

        // uuid_generate_v4() lo provee esta extensión; synchronize la creaba solo.
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
        await queryRunner.query(`CREATE TYPE "public"."products_gender_enum" AS ENUM('MASCULINO', 'FEMENINO', 'UNISEX')`);
        await queryRunner.query(`CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "slug" character varying NOT NULL, "price" numeric(10,2) NOT NULL, "size" character varying NOT NULL, "brand" character varying NOT NULL, "stock" integer NOT NULL DEFAULT '1', "images_urls" jsonb NOT NULL DEFAULT '[]', "is_active" boolean NOT NULL DEFAULT true, "description" text, "gender" "public"."products_gender_enum" NOT NULL DEFAULT 'UNISEX', CONSTRAINT "UQ_464f927ae360106b783ed0b4106" UNIQUE ("slug"), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "order_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "price_at_moment" numeric(10,2) NOT NULL, "quantity" integer NOT NULL DEFAULT '1', "orderId" uuid, "productId" uuid, CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "payment_evidences" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "s3_key" character varying NOT NULL, "s3_bucket" character varying NOT NULL, "user_note" character varying, "verified_by_admin_id" uuid, "uploaded_at" TIMESTAMP NOT NULL DEFAULT now(), "paymentId" uuid, CONSTRAINT "REL_4ce21b8f248084147e9f0b5587" UNIQUE ("paymentId"), CONSTRAINT "PK_12872ecb2f85dad33dd9f2a3ba8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."payments_method_enum" AS ENUM('CREDIT_CARD', 'BANK_TRANSFER')`);
        await queryRunner.query(`CREATE TABLE "payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "method" "public"."payments_method_enum" NOT NULL, "amount" numeric(10,2) NOT NULL, "external_reference" character varying, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "orderId" uuid, CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."orders_status_enum" AS ENUM('PENDING_PAYMENT', 'WAITING_PROOF', 'VERIFYING_PAYMENT', 'PAID', 'SHIPPED', 'CANCELLED', 'COMPLETED')`);
        await queryRunner.query(`CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "subtotal" numeric(10,2) NOT NULL, "shipping_cost" numeric(10,2) NOT NULL, "total_amount" numeric(10,2) NOT NULL, "discount_applied" numeric(10,2) NOT NULL DEFAULT '0', "status" "public"."orders_status_enum" NOT NULL DEFAULT 'PENDING_PAYMENT', "shipping_address_snapshot" jsonb NOT NULL, "tracking_number" character varying, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "wishlist_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "added_at" TIMESTAMP NOT NULL DEFAULT now(), "userId" uuid, "productId" uuid, CONSTRAINT "UQ_d461b3ed3990144aa6d5c45083b" UNIQUE ("userId", "productId"), CONSTRAINT "PK_0bd52924a97cda208ed2a07bd69" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('CUSTOMER', 'ADMIN')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "password_hash" character varying NOT NULL, "full_name" character varying NOT NULL, "role" "public"."users_role_enum" NOT NULL DEFAULT 'CUSTOMER', "is_vip" boolean NOT NULL DEFAULT false, "failed_login_attempts" integer NOT NULL DEFAULT '0', "lockout_until" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."audit_logs_action_type_enum" AS ENUM('LOGIN_FAILED', 'ADMIN_ACTION', 'SENSITIVE_DATA_CHANGE', 'ORDER_STATUS_CHANGE', 'HTTP_REQUEST')`);
        await queryRunner.query(`CREATE TABLE "audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" character varying, "action_type" "public"."audit_logs_action_type_enum" NOT NULL DEFAULT 'HTTP_REQUEST', "ip_address" character varying NOT NULL, "resource_affected" character varying NOT NULL, "details" jsonb, "timestamp" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "shipping_rates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "province" character varying NOT NULL, "city" character varying NOT NULL, "cost" numeric(10,2) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_c97b830633433697b24df68885a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "order_items" ADD CONSTRAINT "FK_f1d359a55923bb45b057fbdab0d" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_items" ADD CONSTRAINT "FK_cdb99c05982d5191ac8465ac010" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payment_evidences" ADD CONSTRAINT "FK_4ce21b8f248084147e9f0b5587f" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_af929a5f2a400fdb6913b4967e1" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wishlist_items" ADD CONSTRAINT "FK_3167e7490f12ed329a36703d980" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "wishlist_items" ADD CONSTRAINT "FK_485ece8ab9b569d1c560144aa25" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(): Promise<void> {
        // Intencionalmente vacío: revertir la línea base borraría TODAS las
        // tablas y sus datos. Si de verdad se necesita, hacerlo a mano.
    }

}
