# Database Status Report

## Database Information
- **Database Type**: PostgreSQL 14
- **Database Name**: wx_shop
- **Host**: localhost:5432
- **User**: postgres
- **Encoding**: UTF8

## Migration Status

### Medusa Core Migrations
✅ **Completed Successfully** - All 75 Medusa core migrations executed
- Last migration: `AlterCustomerUniqueConstraint1709888477798`
- Total Medusa core tables: **102 tables**

### Custom Tables
✅ **All 16 custom tables created successfully**

| # | Table Name | Description | Sample Data |
|---|------------|-------------|-------------|
| 1 | `payment_callback_log` | 支付回调日志表 | 3 records |
| 2 | `coupon` | 优惠券表 | 4 records |
| 3 | `customer_coupon` | 用户优惠券表 | 0 records |
| 4 | `promotion` | 促销活动表 | 2 records |
| 5 | `shipping_provider` | 物流服务商表 | 5 records |
| 6 | `shipping_template` | 运费模板表 | 2 records |
| 7 | `after_sales_request` | 售后申请表 (renamed from `return`) | 0 records |
| 8 | `after_sales_item` | 售后商品明细表 (renamed from `return_item`) | 0 records |
| 9 | `role` | 角色表 | 3 records |
| 10 | `permission` | 权限表 | 10 records |
| 11 | `role_permission` | 角色权限关联表 | 0 records |
| 12 | `user_role` | 用户角色关联表 | 0 records |
| 13 | `admin_user` | 管理员用户表 | 3 records |
| 14 | `system_setting` | 系统设置表 | 9 records |
| 15 | `uploaded_file` | 上传文件表 | 4 records |
| 16 | `operation_log` | 操作日志表 | 6 records |

**Total Tables**: 118 (102 Medusa core + 16 custom)

## Table Naming Changes

Due to conflicts with Medusa's built-in tables, the following tables were renamed:

| Original Name | New Name | Reason |
|---------------|----------|--------|
| `return` | `after_sales_request` | Medusa already has a `return` table for order returns |
| `return_item` | `after_sales_item` | Medusa already has a `return_item` table |

## Sample Data Summary

### System Settings (9 records)
- customer_service_phone: 400-123-4567
- about_us, privacy_policy, after_sales_rules
- order_timeout_minutes: 30
- inventory_warning_threshold: 10
- activity_expiration_check_enabled: true
- max_upload_file_size: 10MB
- allowed_file_types: JPEG, PNG, GIF, WebP

### Roles (3 records)
- 管理员 (Administrator) - Full permissions
- 运营 (Operator) - Product, marketing, order management
- 财务 (Finance) - Order reconciliation and invoicing

### Permissions (10 records)
- product:read, product:write
- order:read, order:write
- customer:read, customer:write
- coupon:read, coupon:write
- setting:read, setting:write

### Admin Users (3 records)
- admin@example.com (Administrator)
- operator@example.com (Operator)
- finance@example.com (Finance)
- Default password: admin123 (hashed)

### Coupons (4 records)
- WELCOME10: ¥10 off for new users
- SAVE20: ¥20 off when spending ¥100+
- PERCENT15: 15% off (max ¥50)
- FREESHIP: Free shipping

### Promotions (2 records)
- Buy 2 Get 1 Free (specific products)
- ¥50 off when spending ¥300+ (all products)

### Shipping Providers (5 records)
- 顺丰速运 (SF Express)
- 中通快递 (ZTO Express)
- 圆通速递 (YTO Express)
- 韵达快递 (YD Express)
- 申通快递 (STO Express)

### Shipping Templates (2 records)
- Standard shipping: ¥10 flat rate, free shipping over ¥99
- Weight-based: ¥8 base + ¥5 per kg, free shipping over ¥199

### Operation Logs (6 records)
- Sample logs for product creation, updates, order processing, coupon creation, data export

## SQL Scripts

### Table Creation
- **File**: `medusa-backend/sql/create-all-tables-postgres.sql`
- **Description**: Creates all 16 custom tables with proper indexes and comments
- **Usage**: `PGPASSWORD=123456 psql -U postgres -d wx_shop -f medusa-backend/sql/create-all-tables-postgres.sql`

### Sample Data Insertion
- **File**: `medusa-backend/sql/insert-sample-data-postgres.sql`
- **Description**: Inserts sample data for testing and development
- **Usage**: `PGPASSWORD=123456 psql -U postgres -d wx_shop -f medusa-backend/sql/insert-sample-data-postgres.sql`

## Database Schema Features

### Data Types
- **JSONB**: Used for flexible metadata and configuration storage
- **ENUM Types**: Used for status fields and categorical data
- **TIMESTAMP WITH TIME ZONE**: All timestamps include timezone information
- **VARCHAR vs TEXT**: VARCHAR for limited-length fields, TEXT for unlimited content

### Indexes
- Primary key indexes on all `id` columns
- Foreign key indexes for relationships
- Status and date indexes for common queries
- Unique indexes for business constraints (e.g., coupon codes, email addresses)

### Comments
- All tables have Chinese descriptions
- All columns have Chinese comments explaining their purpose
- Helps with database documentation and maintenance

## Next Steps

1. ✅ Medusa core migrations completed
2. ✅ Custom tables created
3. ✅ Sample data inserted
4. 🔄 **Current**: Implement operation log middleware and APIs (Task 14.2)
5. ⏳ Update TypeScript models to match new table names
6. ⏳ Test database connections and queries
7. ⏳ Implement remaining business logic

## Notes

- PostgreSQL was chosen over MySQL for better Medusa compatibility
- All custom tables use `TIMESTAMP WITH TIME ZONE` for proper timezone handling
- JSONB is used instead of JSON for better query performance
- Table and column names use snake_case to match PostgreSQL conventions
- All monetary values are stored in cents (分) as integers to avoid floating-point precision issues

## Verification Commands

```bash
# Check total table count
PGPASSWORD=123456 psql -U postgres -d wx_shop -c "\dt" | wc -l

# List all custom tables
PGPASSWORD=123456 psql -U postgres -d wx_shop -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('payment_callback_log', 'coupon', 'customer_coupon', 'promotion', 'shipping_provider', 'shipping_template', 'after_sales_request', 'after_sales_item', 'role', 'permission', 'role_permission', 'user_role', 'admin_user', 'system_setting', 'uploaded_file', 'operation_log') ORDER BY table_name;"

# Check sample data counts
PGPASSWORD=123456 psql -U postgres -d wx_shop -c "SELECT 'system_setting' as table_name, COUNT(*) as count FROM system_setting UNION ALL SELECT 'role', COUNT(*) FROM role UNION ALL SELECT 'permission', COUNT(*) FROM permission;"

# Test database connection
PGPASSWORD=123456 psql -U postgres -d wx_shop -c "SELECT version();"
```

---

**Last Updated**: 2026-05-04
**Status**: ✅ Database setup complete, ready for application development
