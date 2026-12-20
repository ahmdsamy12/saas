import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizeOrganizationOwnership1797247362398 implements MigrationInterface {
  name = 'NormalizeOrganizationOwnership1797247362398';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Remove the duplicated owner reference from organizations.
    await queryRunner.query(`
      ALTER TABLE "organizations"
      DROP CONSTRAINT "FK_a8afaf18799fd187cbe8e998dcd"
    `);

    await queryRunner.query(`
      ALTER TABLE "organizations"
      DROP COLUMN "owner_user_id"
    `);

    // Ensure only one current OWNER exists per organization.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_active_organization_owner"
      ON "organization_members" ("organization_id")
      WHERE "role" = 'OWNER'
        AND "status" IN ('ACTIVE', 'SUSPENDED')
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "public"."uq_active_organization_owner"
    `);

    // Restore the old owner reference.
    await queryRunner.query(`
      ALTER TABLE "organizations"
      ADD COLUMN "owner_user_id" uuid
    `);

    await queryRunner.query(`
      UPDATE "organizations" AS org
      SET "owner_user_id" = member."user_id"
      FROM "organization_members" AS member
      WHERE member."organization_id" = org."id"
        AND member."role" = 'OWNER'
        AND member."status" IN ('ACTIVE', 'SUSPENDED')
    `);

    await queryRunner.query(`
      ALTER TABLE "organizations"
      ALTER COLUMN "owner_user_id" SET NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "organizations"
      ADD CONSTRAINT "FK_a8afaf18799fd187cbe8e998dcd"
      FOREIGN KEY ("owner_user_id")
      REFERENCES "users"("id")
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);
  }
}
