/**
 * Migration: Create User Management Tables
 * 
 * Creates tables and fields for user management and RBAC:
 * - Adds status field to customers table
 * - Creates roles table
 * - Creates permissions table
 * - Creates role_permissions junction table
 * - Creates user_roles junction table
 * - Creates admin_users table
 * 
 * **Validates: Requirements 11.1, 11.2, 11.3, 11.4, 11.5, 12.1, 12.2, 12.3, 12.4, 12.7**
 */

import { MigrationInterface, QueryRunner, Table, TableColumn, TableForeignKey, TableIndex } from "typeorm";

export class CreateUserManagementTables1706000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add status field to customers table if it doesn't exist
    const customersTable = await queryRunner.getTable("customer");
    const statusColumn = customersTable?.findColumnByName("status");
    
    if (!statusColumn) {
      await queryRunner.addColumn(
        "customer",
        new TableColumn({
          name: "status",
          type: "enum",
          enum: ["active", "disabled"],
          default: "'active'",
        })
      );
    }

    // Create roles table
    await queryRunner.createTable(
      new Table({
        name: "role",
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
            length: "100",
            isUnique: true,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "is_preset",
            type: "boolean",
            default: false,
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

    // Create permissions table
    await queryRunner.createTable(
      new Table({
        name: "permission",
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
            length: "100",
            isUnique: true,
          },
          {
            name: "resource",
            type: "varchar",
            length: "50",
          },
          {
            name: "action",
            type: "varchar",
            length: "50",
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "created_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
          },
        ],
      }),
      true
    );

    // Create role_permissions junction table
    await queryRunner.createTable(
      new Table({
        name: "role_permission",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "36",
            isPrimary: true,
          },
          {
            name: "role_id",
            type: "varchar",
            length: "36",
          },
          {
            name: "permission_id",
            type: "varchar",
            length: "36",
          },
          {
            name: "created_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
          },
        ],
      }),
      true
    );

    // Add foreign keys for role_permissions
    await queryRunner.createForeignKey(
      "role_permission",
      new TableForeignKey({
        columnNames: ["role_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "role",
        onDelete: "CASCADE",
      })
    );

    await queryRunner.createForeignKey(
      "role_permission",
      new TableForeignKey({
        columnNames: ["permission_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "permission",
        onDelete: "CASCADE",
      })
    );

    // Create user_roles junction table
    await queryRunner.createTable(
      new Table({
        name: "user_role",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "36",
            isPrimary: true,
          },
          {
            name: "user_id",
            type: "varchar",
            length: "36",
          },
          {
            name: "role_id",
            type: "varchar",
            length: "36",
          },
          {
            name: "assigned_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
          },
        ],
      }),
      true
    );

    // Add foreign keys for user_roles
    await queryRunner.createForeignKey(
      "user_role",
      new TableForeignKey({
        columnNames: ["user_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "customer",
        onDelete: "CASCADE",
      })
    );

    await queryRunner.createForeignKey(
      "user_role",
      new TableForeignKey({
        columnNames: ["role_id"],
        referencedColumnNames: ["id"],
        referencedTableName: "role",
        onDelete: "CASCADE",
      })
    );

    // Create admin_users table
    await queryRunner.createTable(
      new Table({
        name: "admin_user",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "36",
            isPrimary: true,
          },
          {
            name: "email",
            type: "varchar",
            length: "255",
            isUnique: true,
          },
          {
            name: "password_hash",
            type: "varchar",
            length: "255",
          },
          {
            name: "first_name",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "last_name",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "status",
            type: "enum",
            enum: ["active", "disabled"],
            default: "'active'",
          },
          {
            name: "last_login_at",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "failed_login_attempts",
            type: "int",
            default: 0,
          },
          {
            name: "locked_until",
            type: "timestamp",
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

    // Create indexes
    await queryRunner.createIndex(
      "customer",
      new TableIndex({
        name: "IDX_customer_status",
        columnNames: ["status"],
      })
    );

    await queryRunner.createIndex(
      "role_permission",
      new TableIndex({
        name: "IDX_role_permission_role_id",
        columnNames: ["role_id"],
      })
    );

    await queryRunner.createIndex(
      "role_permission",
      new TableIndex({
        name: "IDX_role_permission_permission_id",
        columnNames: ["permission_id"],
      })
    );

    await queryRunner.createIndex(
      "user_role",
      new TableIndex({
        name: "IDX_user_role_user_id",
        columnNames: ["user_id"],
      })
    );

    await queryRunner.createIndex(
      "user_role",
      new TableIndex({
        name: "IDX_user_role_role_id",
        columnNames: ["role_id"],
      })
    );

    await queryRunner.createIndex(
      "admin_user",
      new TableIndex({
        name: "IDX_admin_user_email",
        columnNames: ["email"],
      })
    );

    await queryRunner.createIndex(
      "admin_user",
      new TableIndex({
        name: "IDX_admin_user_status",
        columnNames: ["status"],
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.dropIndex("admin_user", "IDX_admin_user_status");
    await queryRunner.dropIndex("admin_user", "IDX_admin_user_email");
    await queryRunner.dropIndex("user_role", "IDX_user_role_role_id");
    await queryRunner.dropIndex("user_role", "IDX_user_role_user_id");
    await queryRunner.dropIndex("role_permission", "IDX_role_permission_permission_id");
    await queryRunner.dropIndex("role_permission", "IDX_role_permission_role_id");
    await queryRunner.dropIndex("customer", "IDX_customer_status");

    // Drop tables
    await queryRunner.dropTable("admin_user");
    await queryRunner.dropTable("user_role");
    await queryRunner.dropTable("role_permission");
    await queryRunner.dropTable("permission");
    await queryRunner.dropTable("role");

    // Remove status column from customers table
    await queryRunner.dropColumn("customer", "status");
  }
}
