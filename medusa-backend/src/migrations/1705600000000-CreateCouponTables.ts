import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from "typeorm";

export class CreateCouponTables1705600000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create coupons table
    await queryRunner.createTable(
      new Table({
        name: "coupon",
        columns: [
          {
            name: "id",
            type: "varchar",
            isPrimary: true,
          },
          {
            name: "code",
            type: "varchar",
            length: "50",
            isUnique: true,
          },
          {
            name: "title",
            type: "varchar",
            length: "255",
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "type",
            type: "enum",
            enum: ["fixed", "percentage", "free_shipping"],
          },
          {
            name: "value",
            type: "int",
          },
          {
            name: "minimum_amount",
            type: "int",
            default: 0,
          },
          {
            name: "maximum_amount",
            type: "int",
            isNullable: true,
          },
          {
            name: "usage_limit",
            type: "int",
            isNullable: true,
          },
          {
            name: "usage_count",
            type: "int",
            default: 0,
          },
          {
            name: "customer_usage_limit",
            type: "int",
            default: 1,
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
            name: "is_stackable",
            type: "boolean",
            default: false,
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

    // Create indexes for coupons table
    await queryRunner.createIndex(
      "coupon",
      new TableIndex({
        name: "IDX_coupon_code",
        columnNames: ["code"],
      })
    );

    await queryRunner.createIndex(
      "coupon",
      new TableIndex({
        name: "IDX_coupon_is_active",
        columnNames: ["is_active"],
      })
    );

    await queryRunner.createIndex(
      "coupon",
      new TableIndex({
        name: "IDX_coupon_valid_from",
        columnNames: ["valid_from"],
      })
    );

    await queryRunner.createIndex(
      "coupon",
      new TableIndex({
        name: "IDX_coupon_valid_until",
        columnNames: ["valid_until"],
      })
    );

    // Create customer_coupon table
    await queryRunner.createTable(
      new Table({
        name: "customer_coupon",
        columns: [
          {
            name: "id",
            type: "varchar",
            isPrimary: true,
          },
          {
            name: "customer_id",
            type: "varchar",
          },
          {
            name: "coupon_id",
            type: "varchar",
          },
          {
            name: "status",
            type: "enum",
            enum: ["available", "used", "expired"],
            default: "'available'",
          },
          {
            name: "used_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "order_id",
            type: "varchar",
            isNullable: true,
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

    // Create indexes for customer_coupon table
    await queryRunner.createIndex(
      "customer_coupon",
      new TableIndex({
        name: "IDX_customer_coupon_customer_id",
        columnNames: ["customer_id"],
      })
    );

    await queryRunner.createIndex(
      "customer_coupon",
      new TableIndex({
        name: "IDX_customer_coupon_coupon_id",
        columnNames: ["coupon_id"],
      })
    );

    await queryRunner.createIndex(
      "customer_coupon",
      new TableIndex({
        name: "IDX_customer_coupon_customer_coupon",
        columnNames: ["customer_id", "coupon_id"],
        isUnique: true,
      })
    );

    // Create foreign keys
    await queryRunner.createForeignKey(
      "customer_coupon",
      new TableForeignKey({
        columnNames: ["customer_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "customer",
        onDelete: "CASCADE",
      })
    );

    await queryRunner.createForeignKey(
      "customer_coupon",
      new TableForeignKey({
        columnNames: ["coupon_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "coupon",
        onDelete: "CASCADE",
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign keys
    const customerCouponTable = await queryRunner.getTable("customer_coupon");
    if (customerCouponTable) {
      const foreignKeys = customerCouponTable.foreignKeys;
      for (const foreignKey of foreignKeys) {
        await queryRunner.dropForeignKey("customer_coupon", foreignKey);
      }
    }

    // Drop tables
    await queryRunner.dropTable("customer_coupon");
    await queryRunner.dropTable("coupon");
  }
}
