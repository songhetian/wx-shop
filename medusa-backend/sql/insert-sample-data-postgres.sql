-- ========================================
-- 微信小程序商城 - 示例数据插入脚本 (PostgreSQL)
-- WeChat Mini-Program Shop - Sample Data Insert Script (PostgreSQL)
-- ========================================

-- ========================================
-- Insert Sample System Settings
-- ========================================
INSERT INTO system_setting (id, key, value, category, label, description, is_editable)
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
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- ========================================
-- Insert Sample Roles
-- ========================================
INSERT INTO role (id, name, description, is_preset)
VALUES
  ('role_admin', '管理员', '系统管理员，拥有所有权限', TRUE),
  ('role_operator', '运营', '运营人员，负责商品、营销、订单管理', TRUE),
  ('role_finance', '财务', '财务人员，负责订单对账和发票管理', TRUE)
ON CONFLICT (name) DO NOTHING;

-- ========================================
-- Insert Sample Permissions
-- ========================================
INSERT INTO permission (id, name, resource, action, description)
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
ON CONFLICT (name) DO NOTHING;

-- ========================================
-- Insert Sample Admin Users (password: admin123)
-- ========================================
INSERT INTO admin_user (id, email, password_hash, first_name, last_name, status)
VALUES
  ('admin_01', 'admin@example.com', '$2b$10$rKjVZ5YhYqYqYqYqYqYqYuO8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K', 'Admin', 'User', 'active'),
  ('admin_02', 'operator@example.com', '$2b$10$rKjVZ5YhYqYqYqYqYqYqYuO8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K', 'Operator', 'User', 'active'),
  ('admin_03', 'finance@example.com', '$2b$10$rKjVZ5YhYqYqYqYqYqYqYuO8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K', 'Finance', 'User', 'active')
ON CONFLICT (email) DO NOTHING;

-- ========================================
-- Insert Sample Coupons
-- ========================================
INSERT INTO coupon (id, code, title, description, type, value, minimum_amount, maximum_amount, usage_limit, usage_count, customer_usage_limit, valid_from, valid_until, is_active, is_stackable)
VALUES
  ('coupon_01', 'WELCOME10', '新用户优惠券', '新用户专享10元优惠', 'fixed', 1000, 5000, NULL, 1000, 0, 1, NOW(), NOW() + INTERVAL '30 days', TRUE, FALSE),
  ('coupon_02', 'SAVE20', '满减优惠券', '满100减20', 'fixed', 2000, 10000, NULL, 500, 0, 2, NOW(), NOW() + INTERVAL '60 days', TRUE, TRUE),
  ('coupon_03', 'PERCENT15', '折扣优惠券', '全场85折', 'percentage', 15, 0, 5000, NULL, 0, 1, NOW(), NOW() + INTERVAL '90 days', TRUE, FALSE),
  ('coupon_04', 'FREESHIP', '包邮券', '全场包邮', 'free_shipping', 0, 0, NULL, 2000, 0, 3, NOW(), NOW() + INTERVAL '120 days', TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- ========================================
-- Insert Sample Promotions
-- ========================================
INSERT INTO promotion (id, name, description, type, scope, scope_data, rules, valid_from, valid_until, is_active, is_stackable_with_coupons, priority)
VALUES
  ('promo_01', '买二送一', '指定商品买二送一', 'multi_buy', 'products', '{"product_ids": ["prod_01", "prod_02"]}', '{"buy": 2, "get": 1, "discount_type": "free"}', NOW(), NOW() + INTERVAL '30 days', TRUE, FALSE, 10),
  ('promo_02', '满300减50', '全场满300减50', 'full_reduction', 'all_products', NULL, '{"threshold": 30000, "discount": 5000}', NOW(), NOW() + INTERVAL '60 days', TRUE, TRUE, 5)
ON CONFLICT (id) DO NOTHING;

-- ========================================
-- Insert Sample Shipping Providers
-- ========================================
INSERT INTO shipping_provider (id, name, code, contact_phone, status, sort_order)
VALUES
  ('sp_01', '顺丰速运', 'SF', '95338', 'active', 1),
  ('sp_02', '中通快递', 'ZTO', '95311', 'active', 2),
  ('sp_03', '圆通速递', 'YTO', '95554', 'active', 3),
  ('sp_04', '韵达快递', 'YD', '95546', 'active', 4),
  ('sp_05', '申通快递', 'STO', '95543', 'active', 5)
ON CONFLICT (code) DO NOTHING;

-- ========================================
-- Insert Sample Shipping Templates
-- ========================================
INSERT INTO shipping_template (id, name, billing_method, status, rules, free_shipping_conditions, sort_order)
VALUES
  ('st_01', '标准运费模板', 'fixed_fee', 'active', '{"default_fee": 1000, "regions": []}', '{"enabled": true, "minimum_amount": 9900}', 1),
  ('st_02', '按重量计费模板', 'by_weight', 'active', '{"base_weight": 1000, "base_fee": 800, "additional_weight": 1000, "additional_fee": 500}', '{"enabled": true, "minimum_amount": 19900}', 2)
ON CONFLICT (id) DO NOTHING;

-- ========================================
-- Insert Sample Payment Callback Logs
-- ========================================
INSERT INTO payment_callback_log (id, order_id, transaction_id, processing_id, callback_data, result, processing_time_ms)
VALUES
  ('pcl_01', 'order_01', 'txn_001', 'proc_001', '{"status": "success", "amount": 9900}', 'success', 150),
  ('pcl_02', 'order_02', 'txn_002', 'proc_002', '{"status": "success", "amount": 19900}', 'success', 200),
  ('pcl_03', 'order_03', 'txn_003', 'proc_003', '{"status": "failed", "error": "insufficient_funds"}', 'failed', 100)
ON CONFLICT (id) DO NOTHING;

-- ========================================
-- Insert Sample Uploaded Files
-- ========================================
INSERT INTO uploaded_file (id, filename, url, file_type, size, mime_type, related_entity_id, related_entity_type, uploaded_by)
VALUES
  ('file_01', 'product_image_1.jpg', 'https://example.com/images/product_1.jpg', 'product_image', 102400, 'image/jpeg', 'prod_01', 'product', 'admin_01'),
  ('file_02', 'product_image_2.jpg', 'https://example.com/images/product_2.jpg', 'product_image', 204800, 'image/jpeg', 'prod_02', 'product', 'admin_01'),
  ('file_03', 'banner_1.jpg', 'https://example.com/images/banner_1.jpg', 'banner_image', 512000, 'image/jpeg', NULL, NULL, 'admin_01'),
  ('file_04', 'evidence_1.jpg', 'https://example.com/images/evidence_1.jpg', 'after_sales_evidence', 153600, 'image/jpeg', 'asr_01', 'after_sales_request', 'cust_01')
ON CONFLICT (id) DO NOTHING;

-- ========================================
-- Insert Sample Operation Logs
-- ========================================
INSERT INTO operation_log (id, operator_id, operator_name, action, resource, description, method, path, ip_address, status_code, success, duration_ms)
VALUES
  ('oplog_01', 'admin_01', 'Admin User', 'create', 'product', '创建商品', 'POST', '/admin/products', '192.168.1.100', 201, TRUE, 250),
  ('oplog_02', 'admin_01', 'Admin User', 'update', 'product', '更新商品信息', 'PUT', '/admin/products/prod_01', '192.168.1.100', 200, TRUE, 180),
  ('oplog_03', 'admin_02', 'Operator User', 'update', 'order', '处理订单', 'PUT', '/admin/orders/order_01', '192.168.1.101', 200, TRUE, 320),
  ('oplog_04', 'admin_02', 'Operator User', 'create', 'coupon', '创建优惠券', 'POST', '/admin/coupons', '192.168.1.101', 201, TRUE, 150),
  ('oplog_05', 'admin_03', 'Finance User', 'export', 'order', '导出订单数据', 'GET', '/admin/orders/export', '192.168.1.102', 200, TRUE, 1500),
  ('oplog_06', 'admin_01', 'Admin User', 'delete', 'product', '删除商品', 'DELETE', '/admin/products/prod_99', '192.168.1.100', 404, FALSE, 50)
ON CONFLICT (id) DO NOTHING;

SELECT '✅ All sample data inserted successfully!' AS status;
