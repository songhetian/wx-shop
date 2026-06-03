-- Create operation_log table for task 14.2
-- Validates: Requirement 15.3, 15.4

USE wx_shop;

CREATE TABLE IF NOT EXISTS `operation_log` (
  `id` VARCHAR(255) NOT NULL PRIMARY KEY,
  `operator_id` VARCHAR(255) NOT NULL COMMENT '操作人ID',
  `operator_name` VARCHAR(255) NOT NULL COMMENT '操作人姓名',
  `action` ENUM('create', 'update', 'delete', 'batch_update', 'batch_delete', 'export', 'import', 'login', 'logout', 'other') NOT NULL DEFAULT 'other' COMMENT '操作类型',
  `resource` ENUM('product', 'order', 'customer', 'coupon', 'promotion', 'shipping_provider', 'return', 'user', 'role', 'permission', 'setting', 'file', 'auth', 'other') NOT NULL DEFAULT 'other' COMMENT '资源类型',
  `resource_id` VARCHAR(255) NULL COMMENT '资源ID',
  `description` TEXT NOT NULL COMMENT '操作描述',
  `method` VARCHAR(10) NOT NULL COMMENT 'HTTP方法',
  `path` VARCHAR(500) NOT NULL COMMENT '请求路径',
  `ip_address` VARCHAR(45) NOT NULL COMMENT 'IP地址',
  `user_agent` TEXT NULL COMMENT '用户代理',
  `request_body` JSON NULL COMMENT '请求体',
  `status_code` INT NULL COMMENT 'HTTP状态码',
  `success` BOOLEAN NOT NULL DEFAULT TRUE COMMENT '是否成功',
  `error_message` TEXT NULL COMMENT '错误信息',
  `duration_ms` INT NULL COMMENT '执行时长(毫秒)',
  `metadata` JSON NULL COMMENT '额外元数据',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  
  INDEX `IDX_operation_log_operator_id` (`operator_id`),
  INDEX `IDX_operation_log_action` (`action`),
  INDEX `IDX_operation_log_resource` (`resource`),
  INDEX `IDX_operation_log_ip_address` (`ip_address`),
  INDEX `IDX_operation_log_created_at` (`created_at`),
  INDEX `IDX_operation_log_operator_created` (`operator_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='操作日志表';

-- Insert sample data for testing
INSERT INTO `operation_log` (`id`, `operator_id`, `operator_name`, `action`, `resource`, `resource_id`, `description`, `method`, `path`, `ip_address`, `user_agent`, `status_code`, `success`, `duration_ms`, `created_at`)
VALUES
  ('log_001', 'admin_001', '管理员张三', 'create', 'product', 'prod_123', '创建商品：iPhone 15 Pro', 'POST', '/admin/products', '192.168.1.100', 'Mozilla/5.0', 200, TRUE, 150, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
  ('log_002', 'admin_001', '管理员张三', 'update', 'product', 'prod_123', '更新商品价格', 'PUT', '/admin/products/prod_123', '192.168.1.100', 'Mozilla/5.0', 200, TRUE, 80, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
  ('log_003', 'admin_002', '运营李四', 'create', 'coupon', 'coupon_456', '创建优惠券：新年大促', 'POST', '/admin/coupons', '192.168.1.101', 'Mozilla/5.0', 200, TRUE, 120, DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
  ('log_004', 'admin_002', '运营李四', 'batch_update', 'order', NULL, '批量发货 10 个订单', 'POST', '/admin/orders/batch-fulfill', '192.168.1.101', 'Mozilla/5.0', 200, TRUE, 2500, DATE_SUB(NOW(), INTERVAL 15 MINUTE)),
  ('log_005', 'admin_003', '财务王五', 'export', 'order', NULL, '导出订单数据', 'GET', '/admin/orders/export', '192.168.1.102', 'Mozilla/5.0', 200, TRUE, 3200, DATE_SUB(NOW(), INTERVAL 5 MINUTE)),
  ('log_006', 'admin_001', '管理员张三', 'delete', 'product', 'prod_789', '删除商品', 'DELETE', '/admin/products/prod_789', '192.168.1.100', 'Mozilla/5.0', 200, TRUE, 90, NOW());

SELECT '✅ operation_log table created successfully!' AS status;
SELECT COUNT(*) AS sample_data_count FROM operation_log;
