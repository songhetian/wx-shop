-- ========================================
-- 微信小程序商城 - 完整数据库表创建脚本
-- WeChat Mini-Program Shop - Complete Database Schema
-- ========================================

USE wx_shop;

SET FOREIGN_KEY_CHECKS = 0;

-- ========================================
-- 1. Payment Callback Log Table
-- ========================================
CREATE TABLE IF NOT EXISTS `payment_callback_log` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `order_id` VARCHAR(255) NOT NULL COMMENT '订单ID',
  `transaction_id` VARCHAR(255) NOT NULL COMMENT '交易流水号',
  `processing_id` VARCHAR(255) NOT NULL COMMENT '处理ID（幂等键）',
  `callback_data` JSON NOT NULL COMMENT '回调数据',
  `result` VARCHAR(50) NOT NULL COMMENT '处理结果: success/failed',
  `error_message` TEXT NULL COMMENT '错误信息',
  `processing_time_ms` INT NOT NULL COMMENT '处理时长(毫秒)',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  INDEX `IDX_payment_callback_order_id` (`order_id`),
  INDEX `IDX_payment_callback_transaction_id` (`transaction_id`),
  INDEX `IDX_payment_callback_processing_id` (`processing_id`),
  INDEX `IDX_payment_callback_result` (`result`),
  INDEX `IDX_payment_callback_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='支付回调日志表';

-- ========================================
-- 2. Coupon Table
-- ========================================
CREATE TABLE IF NOT EXISTS `coupon` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `code` VARCHAR(50) NOT NULL UNIQUE COMMENT '优惠券代码',
  `title` VARCHAR(255) NOT NULL COMMENT '优惠券标题',
  `description` TEXT NULL COMMENT '优惠券描述',
  `type` ENUM('fixed', 'percentage', 'free_shipping') NOT NULL COMMENT '类型：固定金额/百分比/免运费',
  `value` INT NOT NULL COMMENT '优惠值（分或百分比）',
  `minimum_amount` INT NOT NULL DEFAULT 0 COMMENT '最低消费金额（分）',
  `maximum_amount` INT NULL COMMENT '最高优惠金额（分）',
  `usage_limit` INT NULL COMMENT '总使用次数限制',
  `usage_count` INT NOT NULL DEFAULT 0 COMMENT '已使用次数',
  `customer_usage_limit` INT NOT NULL DEFAULT 1 COMMENT '每人限领次数',
  `valid_from` TIMESTAMP NULL COMMENT '有效期开始',
  `valid_until` TIMESTAMP NULL COMMENT '有效期结束',
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE COMMENT '是否启用',
  `is_stackable` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '是否可叠加',
  `metadata` JSON NULL COMMENT '额外元数据',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_coupon_code` (`code`),
  INDEX `IDX_coupon_is_active` (`is_active`),
  INDEX `IDX_coupon_valid_from` (`valid_from`),
  INDEX `IDX_coupon_valid_until` (`valid_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='优惠券表';

-- ========================================
-- 3. Customer Coupon Table
-- ========================================
CREATE TABLE IF NOT EXISTS `customer_coupon` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `customer_id` VARCHAR(255) NOT NULL COMMENT '用户ID',
  `coupon_id` VARCHAR(255) NOT NULL COMMENT '优惠券ID',
  `status` ENUM('available', 'used', 'expired') NOT NULL DEFAULT 'available' COMMENT '状态',
  `used_at` TIMESTAMP NULL COMMENT '使用时间',
  `order_id` VARCHAR(255) NULL COMMENT '使用的订单ID',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_customer_coupon_customer_id` (`customer_id`),
  INDEX `IDX_customer_coupon_coupon_id` (`coupon_id`),
  UNIQUE INDEX `IDX_customer_coupon_customer_coupon` (`customer_id`, `coupon_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户优惠券表';

-- ========================================
-- 4. Promotion Table
-- ========================================
CREATE TABLE IF NOT EXISTS `promotion` (
  `id` VARCHAR(36) NOT NULL PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL COMMENT '活动名称',
  `description` TEXT NULL COMMENT '活动描述',
  `type` ENUM('multi_buy', 'full_reduction') NOT NULL COMMENT '类型：多件折扣/满减',
  `scope` ENUM('all_products', 'category', 'products') NOT NULL COMMENT '范围',
  `scope_data` JSON NULL COMMENT '范围数据',
  `rules` JSON NOT NULL COMMENT '规则配置',
  `valid_from` TIMESTAMP NULL COMMENT '有效期开始',
  `valid_until` TIMESTAMP NULL COMMENT '有效期结束',
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE COMMENT '是否启用',
  `is_stackable_with_coupons` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '是否可与优惠券叠加',
  `priority` INT NOT NULL DEFAULT 0 COMMENT '优先级',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_promotion_is_active` (`is_active`),
  INDEX `IDX_promotion_type` (`type`),
  INDEX `IDX_promotion_valid_from` (`valid_from`),
  INDEX `IDX_promotion_valid_until` (`valid_until`),
  INDEX `IDX_promotion_priority` (`priority`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='促销活动表';

-- ========================================
-- 5. Shipping Provider Table
-- ========================================
CREATE TABLE IF NOT EXISTS `shipping_provider` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '物流公司名称',
  `code` VARCHAR(50) NOT NULL UNIQUE COMMENT '物流公司代码',
  `contact_phone` VARCHAR(20) NULL COMMENT '联系电话',
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active' COMMENT '状态',
  `api_config` JSON NULL COMMENT 'API配置',
  `logo_url` VARCHAR(500) NULL COMMENT 'Logo URL',
  `description` TEXT NULL COMMENT '描述',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_shipping_provider_code` (`code`),
  INDEX `IDX_shipping_provider_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='物流服务商表';

-- ========================================
-- 6. Shipping Template Table
-- ========================================
CREATE TABLE IF NOT EXISTS `shipping_template` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '模板名称',
  `billing_method` ENUM('by_weight', 'by_quantity', 'fixed_fee') NOT NULL DEFAULT 'fixed_fee' COMMENT '计费方式',
  `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active' COMMENT '状态',
  `rules` JSON NOT NULL COMMENT '运费规则',
  `free_shipping_conditions` JSON NULL COMMENT '包邮条件',
  `description` TEXT NULL COMMENT '描述',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_shipping_template_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='运费模板表';

-- ========================================
-- 7. Return Table
-- ========================================
CREATE TABLE IF NOT EXISTS `return` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `order_id` VARCHAR(255) NOT NULL COMMENT '订单ID',
  `customer_id` VARCHAR(255) NOT NULL COMMENT '用户ID',
  `return_type` ENUM('refund_only', 'return_and_refund') NOT NULL COMMENT '售后类型',
  `status` ENUM('pending', 'approved', 'rejected', 'goods_returned', 'refunded', 'completed', 'cancelled') NOT NULL DEFAULT 'pending' COMMENT '状态',
  `reason` ENUM('quality_issue', 'wrong_item', 'not_as_described', 'size_issue', 'changed_mind', 'other') NOT NULL COMMENT '原因',
  `description` TEXT NULL COMMENT '描述',
  `evidence_images` JSON NULL COMMENT '凭证图片',
  `refund_amount` INT NOT NULL COMMENT '退款金额（分）',
  `return_shipping_provider_id` VARCHAR(255) NULL COMMENT '退货物流公司ID',
  `return_tracking_number` VARCHAR(100) NULL COMMENT '退货物流单号',
  `admin_note` TEXT NULL COMMENT '管理员备注',
  `approved_by` VARCHAR(255) NULL COMMENT '审核人',
  `approved_at` TIMESTAMP NULL COMMENT '审核时间',
  `rejected_at` TIMESTAMP NULL COMMENT '拒绝时间',
  `goods_returned_at` TIMESTAMP NULL COMMENT '收货时间',
  `refunded_at` TIMESTAMP NULL COMMENT '退款时间',
  `completed_at` TIMESTAMP NULL COMMENT '完成时间',
  `cancelled_at` TIMESTAMP NULL COMMENT '取消时间',
  `refund_transaction_id` VARCHAR(255) NULL COMMENT '退款交易ID',
  `inventory_restored` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '库存是否已恢复',
  `coupon_returned` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '优惠券是否已退回',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_return_order_id` (`order_id`),
  INDEX `IDX_return_customer_id` (`customer_id`),
  INDEX `IDX_return_status` (`status`),
  INDEX `IDX_return_shipping_provider_id` (`return_shipping_provider_id`),
  INDEX `IDX_return_tracking_number` (`return_tracking_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='售后申请表';

-- ========================================
-- 8. Return Item Table
-- ========================================
CREATE TABLE IF NOT EXISTS `return_item` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `return_id` VARCHAR(255) NOT NULL COMMENT '售后ID',
  `item_id` VARCHAR(255) NOT NULL COMMENT '订单商品ID',
  `variant_id` VARCHAR(255) NOT NULL COMMENT '商品规格ID',
  `quantity` INT NOT NULL COMMENT '数量',
  `title` VARCHAR(255) NOT NULL COMMENT '商品标题',
  `unit_price` INT NOT NULL COMMENT '单价（分）',
  `total` INT NOT NULL COMMENT '小计（分）',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_return_item_return_id` (`return_id`),
  INDEX `IDX_return_item_item_id` (`item_id`),
  INDEX `IDX_return_item_variant_id` (`variant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='售后商品明细表';

-- ========================================
-- 9. Role Table
-- ========================================
CREATE TABLE IF NOT EXISTS `role` (
  `id` VARCHAR(36) NOT NULL PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE COMMENT '角色名称',
  `description` TEXT NULL COMMENT '角色描述',
  `is_preset` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '是否预设角色',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色表';

-- ========================================
-- 10. Permission Table
-- ========================================
CREATE TABLE IF NOT EXISTS `permission` (
  `id` VARCHAR(36) NOT NULL PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE COMMENT '权限名称',
  `resource` VARCHAR(50) NOT NULL COMMENT '资源',
  `action` VARCHAR(50) NOT NULL COMMENT '操作',
  `description` TEXT NULL COMMENT '描述',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='权限表';

-- ========================================
-- 11. Role Permission Table
-- ========================================
CREATE TABLE IF NOT EXISTS `role_permission` (
  `id` VARCHAR(36) NOT NULL PRIMARY KEY,
  `role_id` VARCHAR(36) NOT NULL COMMENT '角色ID',
  `permission_id` VARCHAR(36) NOT NULL COMMENT '权限ID',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  INDEX `IDX_role_permission_role_id` (`role_id`),
  INDEX `IDX_role_permission_permission_id` (`permission_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色权限关联表';

-- ========================================
-- 12. User Role Table
-- ========================================
CREATE TABLE IF NOT EXISTS `user_role` (
  `id` VARCHAR(36) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(36) NOT NULL COMMENT '用户ID',
  `role_id` VARCHAR(36) NOT NULL COMMENT '角色ID',
  `assigned_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  INDEX `IDX_user_role_user_id` (`user_id`),
  INDEX `IDX_user_role_role_id` (`role_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户角色关联表';

-- ========================================
-- 13. Admin User Table
-- ========================================
CREATE TABLE IF NOT EXISTS `admin_user` (
  `id` VARCHAR(36) NOT NULL PRIMARY KEY,
  `email` VARCHAR(255) NOT NULL UNIQUE COMMENT '邮箱',
  `password_hash` VARCHAR(255) NOT NULL COMMENT '密码哈希',
  `first_name` VARCHAR(100) NULL COMMENT '名',
  `last_name` VARCHAR(100) NULL COMMENT '姓',
  `status` ENUM('active', 'disabled') NOT NULL DEFAULT 'active' COMMENT '状态',
  `last_login_at` TIMESTAMP NULL COMMENT '最后登录时间',
  `failed_login_attempts` INT NOT NULL DEFAULT 0 COMMENT '失败登录次数',
  `locked_until` TIMESTAMP NULL COMMENT '锁定到期时间',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_admin_user_email` (`email`),
  INDEX `IDX_admin_user_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员用户表';

-- ========================================
-- 14. System Setting Table
-- ========================================
CREATE TABLE IF NOT EXISTS `system_setting` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `key` VARCHAR(100) NOT NULL UNIQUE COMMENT '配置键',
  `value` JSON NOT NULL COMMENT '配置值',
  `category` ENUM('basic_info', 'scheduled_task', 'file_management', 'system') NOT NULL DEFAULT 'system' COMMENT '分类',
  `label` VARCHAR(255) NULL COMMENT '标签',
  `description` TEXT NULL COMMENT '描述',
  `is_editable` BOOLEAN NOT NULL DEFAULT TRUE COMMENT '是否可编辑',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  UNIQUE INDEX `IDX_system_setting_key` (`key`),
  INDEX `IDX_system_setting_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='系统设置表';

-- ========================================
-- 15. Uploaded File Table
-- ========================================
CREATE TABLE IF NOT EXISTS `uploaded_file` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `filename` VARCHAR(255) NOT NULL COMMENT '文件名',
  `url` TEXT NOT NULL COMMENT '文件URL',
  `file_type` ENUM('product_image', 'after_sales_evidence', 'category_image', 'banner_image', 'other') NOT NULL DEFAULT 'other' COMMENT '文件类型',
  `size` BIGINT NOT NULL COMMENT '文件大小（字节）',
  `mime_type` VARCHAR(100) NOT NULL COMMENT 'MIME类型',
  `related_entity_id` VARCHAR(255) NULL COMMENT '关联实体ID',
  `related_entity_type` VARCHAR(50) NULL COMMENT '关联实体类型',
  `uploaded_by` VARCHAR(255) NULL COMMENT '上传者ID',
  `metadata` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX `IDX_uploaded_file_type` (`file_type`),
  INDEX `IDX_uploaded_file_related_entity` (`related_entity_id`),
  INDEX `IDX_uploaded_file_uploaded_by` (`uploaded_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='上传文件表';

-- ========================================
-- Insert Default System Settings
-- ========================================
INSERT INTO `system_setting` (`id`, `key`, `value`, `category`, `label`, `description`, `is_editable`)
VALUES
  ('sysset_01', 'customer_service_phone', '"400-123-4567"', 'basic_info', '客服电话', '客户服务热线电话号码', TRUE),
  ('sysset_02', 'about_us', '{"content": "关于我们的内容"}', 'basic_info', '关于我们', '公司介绍和关于我们页面内容', TRUE),
  ('sysset_03', 'privacy_policy', '{"content": "隐私政策内容"}', 'basic_info', '隐私协议', '用户隐私政策和协议内容', TRUE),
  ('sysset_04', 'after_sales_rules', '{"content": "售后规则内容"}', 'basic_info', '售后规则', '售后服务规则和流程说明', TRUE),
  ('sysset_05', 'order_timeout_minutes', '30', 'scheduled_task', '订单超时时间', '未支付订单自动关闭时间（分钟）', TRUE),
  ('sysset_06', 'inventory_warning_threshold', '10', 'scheduled_task', '库存预警阈值', '库存低于此值时发送预警通知', TRUE),
  ('sysset_07', 'activity_expiration_check_enabled', 'true', 'scheduled_task', '活动到期检查', '是否启用活动到期自动下架检查', TRUE),
  ('sysset_08', 'max_upload_file_size', '10485760', 'file_management', '最大上传文件大小', '单个文件最大上传大小（字节），默认10MB', TRUE),
  ('sysset_09', 'allowed_file_types', '["image/jpeg", "image/png", "image/gif", "image/webp"]', 'file_management', '允许的文件类型', '允许上传的文件MIME类型列表', TRUE)
ON DUPLICATE KEY UPDATE `value` = VALUES(`value`);

-- ========================================
-- Insert Sample Roles
-- ========================================
INSERT INTO `role` (`id`, `name`, `description`, `is_preset`)
VALUES
  ('role_admin', '管理员', '系统管理员，拥有所有权限', TRUE),
  ('role_operator', '运营', '运营人员，负责商品、营销、订单管理', TRUE),
  ('role_finance', '财务', '财务人员，负责订单对账和发票管理', TRUE)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- ========================================
-- Insert Sample Permissions
-- ========================================
INSERT INTO `permission` (`id`, `name`, `resource`, `action`, `description`)
VALUES
  ('perm_product_read', 'product:read', 'product', 'read', '查看商品'),
  ('perm_product_write', 'product:write', 'product', 'write', '编辑商品'),
  ('perm_order_read', 'order:read', 'order', 'read', '查看订单'),
  ('perm_order_write', 'order:write', 'order', 'write', '处理订单'),
  ('perm_customer_read', 'customer:read', 'customer', 'read', '查看用户'),
  ('perm_customer_write', 'customer:write', 'customer', 'write', '管理用户'),
  ('perm_coupon_read', 'coupon:read', 'coupon', 'read', '查看优惠券'),
  ('perm_coupon_write', 'coupon:write', 'coupon', 'write', '管理优惠券'),
  ('perm_setting_read', 'setting:read', 'setting', 'read', '查看设置'),
  ('perm_setting_write', 'setting:write', 'setting', 'write', '修改设置')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

SET FOREIGN_KEY_CHECKS = 1;

SELECT '✅ All tables created successfully!' AS status;
SELECT COUNT(*) AS table_count FROM information_schema.tables WHERE table_schema = 'wx_shop';
