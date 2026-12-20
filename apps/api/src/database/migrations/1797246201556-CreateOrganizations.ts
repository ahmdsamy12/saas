import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrganizations1797246201556 implements MigrationInterface {
  name = 'CreateOrganizations1797246201556';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."organizations_status_enum"
      AS ENUM('ACTIVE', 'PENDING_DELETION', 'DELETED')
    `);

    await queryRunner.query(`
      CREATE TABLE "organizations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(150) NOT NULL,
        "slug" character varying(100) NOT NULL,
        "description" text,
        "status" "public"."organizations_status_enum" NOT NULL DEFAULT 'ACTIVE',
        "deletion_requested_at" TIMESTAMP WITH TIME ZONE,
        "deletion_scheduled_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "owner_user_id" uuid NOT NULL,
        CONSTRAINT "PK_6b031fcd0863e3f6b44230163f9"
          PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_organizations_slug"
      ON "organizations" ("slug")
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

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "organizations"
      DROP CONSTRAINT "FK_a8afaf18799fd187cbe8e998dcd"
    `);

    await queryRunner.query(`
      DROP INDEX "public"."uq_organizations_slug"
    `);

    await queryRunner.query(`
      DROP TABLE "organizations"
    `);

    await queryRunner.query(`
      DROP TYPE "public"."organizations_status_enum"
    `);
  }
}
