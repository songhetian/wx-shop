import { MigrationInterface, QueryRunner, Table, TableForeignKey } from "typeorm";

export class CreateShippingTables1705800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create shipping_provider table
    await queryRunner.createTable(
      new Table({
        name: "shipping_provider",
        columns: [
          {
            name: "id",
            type: "varchar",
            isPrimary: true,
          },
          {
            name: "name",
            type: "varchar",
            length: "100",
          },
          {
            name: "code",
            type: "varchar",
            length: "50",
            isUnique: true,
          },
          {
            name: "contact_phone",
            type: "varchar",
            length: "20",
            isNullable: true,
          },
          {
            name: "status",
            type: "enum",
            enum: ["active", "inactive"],
            default: "'active'",
          },
          {
            name: "api_config",
            type: "json",
            isNullable: true,
          },
          {
            name: "logo_url",
            type: "varchar",
            length: "500",
            isNullable: true,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "sort_order",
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
        indices: [
          {
            name: "IDX_shipping_provider_code",
            columnNames: ["code"],
          },
          {
            name: "IDX_shipping_provider_status",
            columnNames: ["status"],
          },
        ],
      }),
      true
    );

    // Create shipping_template table
    await queryRunner.createTable(
      new Table({
        name: "shipping_template",
        columns: [
          {
            name: "id",
            type: "varchar",
            isPrimary: true,
          },
          {
            name: "name",
            type: "varchar",
            length: "100",
          },
          {
            name: "billing_method",
            type: "enum",
            enum: ["by_weight", "by_quantity", "fixed_fee"],
            default: "'fixed_fee'",
          },
          {
            name: "status",
            type: "enum",
            enum: ["active", "inactive"],
            default: "'active'",
          },
          {
            name: "rules",
            type: "json",
          },
          {
            name: "free_shipping_conditions",
            type: "json",
            isNullable: true,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "sort_order",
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
        indices: [
          {
            name: "IDX_shipping_template_status",
            columnNames: ["status"],
          },
        ],
      }),
      true
    );

    // Add columns to fulfillment table
    await queryRunner.query(`
      ALTER TABLE fulfillment
      ADD COLUMN shipping_provider_id VARCHAR(255) NULL,
      ADD COLUMN tracking_number VARCHAR(100) NULL,
      ADD COLUMN fulfillment_status ENUM('pending', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned') DEFAULT 'pending',
      ADD COLUMN shipped_at TIMESTAMP NULL,
      ADD COLUMN delivered_at TIMESTAMP NULL,
      ADD COLUMN estimated_delivery_at TIMESTAMP NULL,
      ADD COLUMN tracking_info JSON NULL,
      ADD COLUMN custom_metadata JSON NULL
    `);

    // Add indices to fulfillment table
    await queryRunner.query(`
      CREATE INDEX IDX_fulfillment_shipping_provider_id ON fulfillment(shipping_provider_id)
    `);
    await queryRunner.query(`
      CREATE INDEX IDX_fulfillment_tracking_number ON fulfillment(tracking_number)
    `);
    await queryRunner.query(`
      CREATE INDEX IDX_fulfillment_status ON fulfillment(fulfillment_status)
    `);

    // Add foreign key constraint
    await queryRunner.createForeignKey(
      "fulfillment",
      new TableForeignKey({
        columnNames: ["shipping_provider_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "shipping_provider",
        onDelete: "SET NULL",
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign key
    const fulfillmentTable = await queryRunner.getTable("fulfillment");
    const foreignKey = fulfillmentTable?.foreignKeys.find(
      (fk) => fk.columnNames.indexOf("shipping_provider_id") !== -1
    );
    if (foreignKey) {
      await queryRunner.dropForeignKey("fulfillment", foreignKey);
    }

    // Drop indices from fulfillment
    await queryRunner.query(`DROP INDEX IDX_fulfillment_shipping_provider_id ON fulfillment`);
    await queryRunner.query(`DROP INDEX IDX_fulfillment_tracking_number ON fulfillment`);
    await queryRunner.query(`DROP INDEX IDX_fulfillment_status ON fulfillment`);

    // Drop columns from fulfillment
    await queryRunner.query(`
      ALTER TABLE fulfillment
      DROP COLUMN shipping_provider_id,
      DROP COLUMN tracking_number,
      DROP COLUMN fulfillment_status,
      DROP COLUMN shipped_at,
      DROP COLUMN delivered_at,
      DROP COLUMN estimated_delivery_at,
      DROP COLUMN tracking_info,
      DROP COLUMN custom_metadata
    `);

    // Drop tables
    await queryRunner.dropTable("shipping_template");
    await queryRunner.dropTable("shipping_provider");
  }
}
