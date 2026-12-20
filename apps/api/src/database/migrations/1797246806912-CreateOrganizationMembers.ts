import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrganizationMembers1797246806912 implements MigrationInterface {
  name = 'CreateOrganizationMembers1797246806912';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."organization_members_role_enum"
      AS ENUM('OWNER', 'ADMIN', 'MEMBER', 'GUEST')
    `);

    await queryRunner.query(`
      CREATE TYPE "public"."organization_members_status_enum"
      AS ENUM('ACTIVE', 'SUSPENDED', 'LEFT')
    `);

    await queryRunner.query(`
      CREATE TABLE "organization_members" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "organization_id" uuid NOT NULL,
        "role" "public"."organization_members_role_enum"
          NOT NULL DEFAULT 'MEMBER',
        "status" "public"."organization_members_status_enum"
          NOT NULL DEFAULT 'ACTIVE',
        "joined_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "left_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_c2b39d5d072886a4d9c8105eb9a"
          PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_organization_members_user"
      ON "organization_members" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_organization_members_organization_status"
      ON "organization_members" ("organization_id", "status")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_active_org_membership"
      ON "organization_members" ("user_id", "organization_id")
      WHERE "status" IN ('ACTIVE', 'SUSPENDED')
    `);

    await queryRunner.query(`
      ALTER TABLE "organization_members"
      ADD CONSTRAINT "FK_89bde91f78d36ca41e9515d91c6"
      FOREIGN KEY ("user_id")
      REFERENCES "users"("id")
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);

    await queryRunner.query(`
      ALTER TABLE "organization_members"
      ADD CONSTRAINT "FK_7062a4fbd9bab22ffd918e5d3d9"
      FOREIGN KEY ("organization_id")
      REFERENCES "organizations"("id")
      ON DELETE RESTRICT
      ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "organization_members"
      DROP CONSTRAINT "FK_7062a4fbd9bab22ffd918e5d3d9"
    `);

    await queryRunner.query(`
      ALTER TABLE "organization_members"
      DROP CONSTRAINT "FK_89bde91f78d36ca41e9515d91c6"
    `);

    await queryRunner.query(`
      DROP INDEX "public"."uq_active_org_membership"
    `);

    await queryRunner.query(`
      DROP INDEX "public"."idx_organization_members_organization_status"
    `);

    await queryRunner.query(`
      DROP INDEX "public"."idx_organization_members_user"
    `);

    await queryRunner.query(`
      DROP TABLE "organization_members"
    `);

    await queryRunner.query(`
      DROP TYPE "public"."organization_members_status_enum"
    `);

    await queryRunner.query(`
      DROP TYPE "public"."organization_members_role_enum"
    `);
  }
}
