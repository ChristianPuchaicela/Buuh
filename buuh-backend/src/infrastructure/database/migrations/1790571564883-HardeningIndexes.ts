import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Spec 016: índices de claves foráneas (H11) y correos sin mayúsculas (H7).
 * Registro y login ya normalizan el correo; aquí se normalizan los existentes
 * para que sus dueños puedan seguir entrando. El índice único de `email` ya
 * existente basta, porque todo se guarda en minúsculas.
 */
export class HardeningIndexes1790571564883 implements MigrationInterface {
    name = 'HardeningIndexes1790571564883'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE INDEX "IDX_order_items_product" ON "order_items" ("productId") `);
        await queryRunner.query(`CREATE INDEX "IDX_order_items_order" ON "order_items" ("orderId") `);
        await queryRunner.query(`CREATE INDEX "IDX_payments_order" ON "payments" ("orderId") `);
        await queryRunner.query(`CREATE INDEX "IDX_orders_created" ON "orders" ("created_at") `);
        await queryRunner.query(`CREATE INDEX "IDX_orders_user" ON "orders" ("userId") `);
        await queryRunner.query(`CREATE INDEX "IDX_payment_events_payment" ON "payment_events" ("paymentId") `);

        // Correos que solo difieren en mayúsculas: no se pueden fusionar solos.
        const duplicates: { email: string }[] = await queryRunner.query(
            `SELECT lower(trim(email)) AS email FROM "users" GROUP BY 1 HAVING count(*) > 1`,
        );
        if (duplicates.length) {
            throw new Error(`Migración 016: cuentas con el mismo correo en distinta capitalización, revisarlas a mano: ${duplicates.map((d) => d.email).join(', ')}`);
        }
        await queryRunner.query(`UPDATE "users" SET "email" = lower(trim("email")) WHERE "email" <> lower(trim("email"))`);
    }

    // No revierte el paso de los correos a minúsculas.
    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_payment_events_payment"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_orders_user"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_orders_created"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_payments_order"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_order_items_order"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_order_items_product"`);
    }

}
