/**
 * Migration: Create Payment Callback Log Table
 * 
 * Creates table for logging all payment callback attempts.
 * 
 * **Requirement 30.6: Record payment callback details**
 */

import { MigrationInterface, QueryRunner, Table, TableIndex } from "typeorm";

export class CreatePaymentCallbackLog1705500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "payment_callback_log",
        columns: [
          {
            name: "id",
            type: "varchar",
            length: "255",
            isPrimary: true,
          },
          {
            name: "order_id",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "transaction_id",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "processing_id",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "callback_data",
            type: "json",
            isNullable: false,
          },
          {
            name: "result",
            type: "varchar",
            length: "50",
            isNullable: false,
            comment: "success or failed",
          },
          {
            name: "error_message",
            type: "text",
            isNullable: true,
          },
          {
            name: "processing_time_ms",
            type: "int",
            isNullable: false,
            comment: "Processing time in milliseconds",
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

    // Create indexes for efficient querying
    await queryRunner.createIndex(
      "payment_callback_log",
      new TableIndex({
        name: "IDX_payment_callback_order_id",
        columnNames: ["order_id"],
      })
    );

    await queryRunner.createIndex(
      "payment_callback_log",
      new TableIndex({
        name: "IDX_payment_callback_transaction_id",
        columnNames: ["transaction_id"],
      })
    );

    await queryRunner.createIndex(
      "payment_callback_log",
      new TableIndex({
        name: "IDX_payment_callback_processing_id",
        columnNames: ["processing_id"],
      })
    );

    await queryRunner.createIndex(
      "payment_callback_log",
      new TableIndex({
        name: "IDX_payment_callback_result",
        columnNames: ["result"],
      })
    );

    await queryRunner.createIndex(
      "payment_callback_log",
      new TableIndex({
        name: "IDX_payment_callback_created_at",
        columnNames: ["created_at"],
      })
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("payment_callback_log");
  }
}
