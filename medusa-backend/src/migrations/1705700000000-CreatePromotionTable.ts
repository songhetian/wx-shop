import { MigrationInterface, QueryRunner, Table, TableIndex } from "typeorm";

export class CreatePromotionTable1705700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "promotion",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "36",
            isPrimary: true,
          },
          {
            name: "name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "type",
            type: "enum",
            enum: ["multi_buy", "full_reduction"],
            isNullable: false,
          },
          {
            name: "scope",
            type: "enum",
            enum: ["all_products", "category", "products"],
            isNullable: false,
          },
          {
            name: "scope_data",
            type: "json",
            isNullable: true,
          },
          {
            name: "rules",
            type: "json",
            isNullable: false,
          },
          {
            name: "valid_from",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "valid_until",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "is_active",
            type: "boolean",
            default: true,
          },
          {
            name: "is_stackable_with_coupons",
            type: "boolean",
            default: false,
          },
          {
            name: "priority",
            type: "int",
            default: 0,
          },
          {
            name: "metadata",
            type: "json",
            isNullable: true,
          },
          {
            name: "created_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
          },
          {
            name: "updated_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
            onUpdate: "CURRENT_TIMESTAMP",
          },
        ],
      }),
      true
    );

    // Create indexes
    await queryRunner.createIndex(
      "promotion",
      new TableIndex({
        name: "IDX_promotion_is_active",
        columnNames: ["is_active"],
      })
    );

    await queryRunner.createIndex(
      "promotion",
      new TableIndex({
        name: "IDX_promotion_type",
        columnNames: ["type"],
      })
    );

    await queryRunner.createIndex(
      "promotion",
      new TableIndex({
        name: "IDX_promotion_valid_from",
        columnNames: ["valid_from"],
      })
    );

    await queryRunner.createIndex(
      "promotion",
      new TableIndex({
        name: "IDX_promotion_valid_until",
        columnNames: ["valid_until"],
      })
    );

    await queryRunner.createIndex(
      "promotion",
      new TableIndex({
        name: "IDX_promotion_priority",
        columnNames: ["priority"],
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("promotion");
  }
}
