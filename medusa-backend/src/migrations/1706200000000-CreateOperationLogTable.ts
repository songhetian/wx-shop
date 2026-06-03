/**
 * Migration: Create Operation Log Table
 * 
 * Creates table for:
 * - operation_log: Records all admin user operations
 * 
 * **Validates: Requirement 15.3**
 */

import { MigrationInterface, QueryRunner, Table, TableIndex } from "typeorm";

export class CreateOperationLogTable1706200000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create operation_log table
    await queryRunner.createTable(
      new Table({
        name: "operation_log",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "255",
            isPrimary: true,
          },
          {
            name: "operator_id",
            type: "varchar",
            length: "255",
          },
          {
            name: "operator_name",
            type: "varchar",
            length: "255",
          },
          {
            name: "action",
            type: "enum",
            enum: [
              "create",
              "update",
              "delete",
              "batch_update",
              "batch_delete",
              "export",
              "import",
              "login",
              "logout",
              "other",
            ],
            default: "'other'",
          },
          {
            name: "resource",
            type: "enum",
            enum: [
              "product",
              "order",
              "customer",
              "coupon",
              "promotion",
              "shipping_provider",
              "return",
              "user",
              "role",
              "permission",
              "setting",
              "file",
              "auth",
              "other",
            ],
            default: "'other'",
          },
          {
            name: "resource_id",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "description",
            type: "text",
          },
          {
            name: "method",
            type: "varchar",
            length: "10",
          },
          {
            name: "path",
            type: "varchar",
            length: "500",
          },
          {
            name: "ip_address",
            type: "varchar",
            length: "45",
          },
          {
            name: "user_agent",
            type: "text",
            isNullable: true,
          },
          {
            name: "request_body",
            type: "json",
            isNullable: true,
          },
          {
            name: "status_code",
            type: "int",
            isNullable: true,
          },
          {
            name: "success",
            type: "boolean",
            default: true,
          },
          {
            name: "error_message",
            type: "text",
            isNullable: true,
          },
          {
            name: "duration_ms",
            type: "int",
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

    // Create index on operator_id for filtering by user
    await queryRunner.createIndex(
      "operation_log",
      new TableIndex({
        name: "IDX_operation_log_operator_id",
        columnNames: ["operator_id"],
      })
    );

    // Create index on action for filtering by action type
    await queryRunner.createIndex(
      "operation_log",
      new TableIndex({
        name: "IDX_operation_log_action",
        columnNames: ["action"],
      })
    );

    // Create index on resource for filtering by resource type
    await queryRunner.createIndex(
      "operation_log",
      new TableIndex({
        name: "IDX_operation_log_resource",
        columnNames: ["resource"],
      })
    );

    // Create index on ip_address for security analysis
    await queryRunner.createIndex(
      "operation_log",
      new TableIndex({
        name: "IDX_operation_log_ip_address",
        columnNames: ["ip_address"],
      })
    );

    // Create index on created_at for date range queries
    await queryRunner.createIndex(
      "operation_log",
      new TableIndex({
        name: "IDX_operation_log_created_at",
        columnNames: ["created_at"],
      })
    );

    // Create composite index for common query patterns
    await queryRunner.createIndex(
      "operation_log",
      new TableIndex({
        name: "IDX_operation_log_operator_created",
        columnNames: ["operator_id", "created_at"],
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.dropIndex(
      "operation_log",
      "IDX_operation_log_operator_created"
    );
    await queryRunner.dropIndex(
      "operation_log",
      "IDX_operation_log_created_at"
    );
    await queryRunner.dropIndex(
      "operation_log",
      "IDX_operation_log_ip_address"
    );
    await queryRunner.dropIndex(
      "operation_log",
      "IDX_operation_log_resource"
    );
    await queryRunner.dropIndex("operation_log", "IDX_operation_log_action");
    await queryRunner.dropIndex(
      "operation_log",
      "IDX_operation_log_operator_id"
    );

    // Drop table
    await queryRunner.dropTable("operation_log");
  }
}
