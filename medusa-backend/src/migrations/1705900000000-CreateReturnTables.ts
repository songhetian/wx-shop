import { MigrationInterface, QueryRunner, Table, TableForeignKey } from "typeorm";

export class CreateReturnTables1705900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create return table
    await queryRunner.createTable(
      new Table({
        name: "return",
        columns: [
          {
            name: "id",
            type: "varchar",
            isPrimary: true,
          },
          {
            name: "order_id",
            type: "varchar",
            isNullable: false,
          },
          {
            name: "customer_id",
            type: "varchar",
            isNullable: false,
          },
          {
            name: "return_type",
            type: "enum",
            enum: ["refund_only", "return_and_refund"],
            isNullable: false,
          },
          {
            name: "status",
            type: "enum",
            enum: [
              "pending",
              "approved",
              "rejected",
              "goods_returned",
              "refunded",
              "completed",
              "cancelled",
            ],
            default: "'pending'",
          },
          {
            name: "reason",
            type: "enum",
            enum: [
              "quality_issue",
              "wrong_item",
              "not_as_described",
              "size_issue",
              "changed_mind",
              "other",
            ],
            isNullable: false,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "evidence_images",
            type: "json",
            isNullable: true,
          },
          {
            name: "refund_amount",
            type: "integer",
            isNullable: false,
          },
          {
            name: "return_shipping_provider_id",
            type: "varchar",
            isNullable: true,
          },
          {
            name: "return_tracking_number",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "admin_note",
            type: "text",
            isNullable: true,
          },
          {
            name: "approved_by",
            type: "varchar",
            isNullable: true,
          },
          {
            name: "approved_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "rejected_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "goods_returned_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "refunded_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "completed_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "cancelled_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "refund_transaction_id",
            type: "varchar",
            isNullable: true,
          },
          {
            name: "inventory_restored",
            type: "boolean",
            default: false,
          },
          {
            name: "coupon_returned",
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

    // Create return_item table
    await queryRunner.createTable(
      new Table({
        name: "return_item",
        columns: [
          {
            name: "id",
            type: "varchar",
            isPrimary: true,
          },
          {
            name: "return_id",
            type: "varchar",
            isNullable: false,
          },
          {
            name: "item_id",
            type: "varchar",
            isNullable: false,
          },
          {
            name: "variant_id",
            type: "varchar",
            isNullable: false,
          },
          {
            name: "quantity",
            type: "integer",
            isNullable: false,
          },
          {
            name: "title",
            type: "varchar",
            isNullable: false,
          },
          {
            name: "unit_price",
            type: "integer",
            isNullable: false,
          },
          {
            name: "total",
            type: "integer",
            isNullable: false,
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

    // Add foreign keys
    await queryRunner.createForeignKey(
      "return",
      new TableForeignKey({
        columnNames: ["order_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "order",
        onDelete: "CASCADE",
      })
    );

    await queryRunner.createForeignKey(
      "return",
      new TableForeignKey({
        columnNames: ["return_shipping_provider_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "shipping_provider",
        onDelete: "SET NULL",
      })
    );

    await queryRunner.createForeignKey(
      "return_item",
      new TableForeignKey({
        columnNames: ["return_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "return",
        onDelete: "CASCADE",
      })
    );

    // Create indexes
    await queryRunner.query(
      `CREATE INDEX "IDX_return_order_id" ON "return" ("order_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_return_customer_id" ON "return" ("customer_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_return_status" ON "return" ("status")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_return_shipping_provider_id" ON "return" ("return_shipping_provider_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_return_tracking_number" ON "return" ("return_tracking_number")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_return_item_return_id" ON "return_item" ("return_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_return_item_item_id" ON "return_item" ("item_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_return_item_variant_id" ON "return_item" ("variant_id")`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(`DROP INDEX "IDX_return_item_variant_id"`);
    await queryRunner.query(`DROP INDEX "IDX_return_item_item_id"`);
    await queryRunner.query(`DROP INDEX "IDX_return_item_return_id"`);
    await queryRunner.query(`DROP INDEX "IDX_return_tracking_number"`);
    await queryRunner.query(`DROP INDEX "IDX_return_shipping_provider_id"`);
    await queryRunner.query(`DROP INDEX "IDX_return_status"`);
    await queryRunner.query(`DROP INDEX "IDX_return_customer_id"`);
    await queryRunner.query(`DROP INDEX "IDX_return_order_id"`);

    // Drop foreign keys
    const returnTable = await queryRunner.getTable("return");
    const returnItemTable = await queryRunner.getTable("return_item");

    if (returnTable) {
      const orderFk = returnTable.foreignKeys.find(
        (fk) => fk.columnNames.indexOf("order_id") !== -1
      );
      if (orderFk) {
        await queryRunner.dropForeignKey("return", orderFk);
      }

      const providerFk = returnTable.foreignKeys.find(
        (fk) => fk.columnNames.indexOf("return_shipping_provider_id") !== -1
      );
      if (providerFk) {
        await queryRunner.dropForeignKey("return", providerFk);
      }
    }

    if (returnItemTable) {
      const returnFk = returnItemTable.foreignKeys.find(
        (fk) => fk.columnNames.indexOf("return_id") !== -1
      );
      if (returnFk) {
        await queryRunner.dropForeignKey("return_item", returnFk);
      }
    }

    // Drop tables
    await queryRunner.dropTable("return_item", true);
    await queryRunner.dropTable("return", true);
  }
}
