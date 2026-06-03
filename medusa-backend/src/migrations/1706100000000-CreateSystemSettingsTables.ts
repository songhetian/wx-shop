/**
 * Migration: Create System Settings Tables
 * 
 * Creates tables for:
 * - system_setting: System configuration settings
 * - uploaded_file: File management and tracking
 */

import { MigrationInterface, QueryRunner, Table, TableIndex } from "typeorm";

export class CreateSystemSettingsTables1706100000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create system_setting table
    await queryRunner.createTable(
      new Table({
        name: "system_setting",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "255",
            isPrimary: true,
          },
          {
            name: "key",
            type: "varchar",
            length: "100",
            isUnique: true,
          },
          {
            name: "value",
            type: "json",
          },
          {
            name: "category",
            type: "enum",
            enum: ["basic_info", "scheduled_task", "file_management", "system"],
            default: "'system'",
          },
          {
            name: "label",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "is_editable",
            type: "boolean",
            default: true,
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

    // Create index on key
    await queryRunner.createIndex(
      "system_setting",
      new TableIndex({
        name: "IDX_system_setting_key",
        columnNames: ["key"],
        isUnique: true,
      })
    );

    // Create index on category
    await queryRunner.createIndex(
      "system_setting",
      new TableIndex({
        name: "IDX_system_setting_category",
        columnNames: ["category"],
      })
    );

    // Create uploaded_file table
    await queryRunner.createTable(
      new Table({
        name: "uploaded_file",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "255",
            isPrimary: true,
          },
          {
            name: "filename",
            type: "varchar",
            length: "255",
          },
          {
            name: "url",
            type: "text",
          },
          {
            name: "file_type",
            type: "enum",
            enum: [
              "product_image",
              "after_sales_evidence",
              "category_image",
              "banner_image",
              "other",
            ],
            default: "'other'",
          },
          {
            name: "size",
            type: "bigint",
          },
          {
            name: "mime_type",
            type: "varchar",
            length: "100",
          },
          {
            name: "related_entity_id",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "related_entity_type",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "uploaded_by",
            type: "varchar",
            length: "255",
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

    // Create indexes on uploaded_file
    await queryRunner.createIndex(
      "uploaded_file",
      new TableIndex({
        name: "IDX_uploaded_file_type",
        columnNames: ["file_type"],
      })
    );

    await queryRunner.createIndex(
      "uploaded_file",
      new TableIndex({
        name: "IDX_uploaded_file_related_entity",
        columnNames: ["related_entity_id"],
      })
    );

    await queryRunner.createIndex(
      "uploaded_file",
      new TableIndex({
        name: "IDX_uploaded_file_uploaded_by",
        columnNames: ["uploaded_by"],
      })
    );

    // Insert default system settings
    await queryRunner.query(`
      INSERT INTO system_setting (id, \`key\`, value, category, label, description, is_editable)
      VALUES
        ('sysset_01', 'customer_service_phone', '"400-123-4567"', 'basic_info', '客服电话', '客户服务热线电话号码', true),
        ('sysset_02', 'about_us', '{"content": "关于我们的内容"}', 'basic_info', '关于我们', '公司介绍和关于我们页面内容', true),
        ('sysset_03', 'privacy_policy', '{"content": "隐私政策内容"}', 'basic_info', '隐私协议', '用户隐私政策和协议内容', true),
        ('sysset_04', 'after_sales_rules', '{"content": "售后规则内容"}', 'basic_info', '售后规则', '售后服务规则和流程说明', true),
        ('sysset_05', 'order_timeout_minutes', '30', 'scheduled_task', '订单超时时间', '未支付订单自动关闭时间（分钟）', true),
        ('sysset_06', 'inventory_warning_threshold', '10', 'scheduled_task', '库存预警阈值', '库存低于此值时发送预警通知', true),
        ('sysset_07', 'activity_expiration_check_enabled', 'true', 'scheduled_task', '活动到期检查', '是否启用活动到期自动下架检查', true),
        ('sysset_08', 'max_upload_file_size', '10485760', 'file_management', '最大上传文件大小', '单个文件最大上传大小（字节），默认10MB', true),
        ('sysset_09', 'allowed_file_types', '["image/jpeg", "image/png", "image/gif", "image/webp"]', 'file_management', '允许的文件类型', '允许上传的文件MIME类型列表', true)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.dropIndex("uploaded_file", "IDX_uploaded_file_uploaded_by");
    await queryRunner.dropIndex("uploaded_file", "IDX_uploaded_file_related_entity");
    await queryRunner.dropIndex("uploaded_file", "IDX_uploaded_file_type");
    await queryRunner.dropIndex("system_setting", "IDX_system_setting_category");
    await queryRunner.dropIndex("system_setting", "IDX_system_setting_key");

    // Drop tables
    await queryRunner.dropTable("uploaded_file");
    await queryRunner.dropTable("system_setting");
  }
}
