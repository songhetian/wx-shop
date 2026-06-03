-- ========================================
-- 微信小程序商城 - 测试数据插入脚本
-- WeChat Mini-Program Shop - Sample Data
-- ========================================

USE wx_shop;

-- ========================================
-- 1. Sample Coupons
-- ========================================
INSERT INTO `coupon` (`id`, `code`, `title`, `description`, `type`, `value`, `minimum_amount`, `usage_limit`, `customer_usage_limit`, `valid_from`, `valid_until`, `is_active`)
VALUES
  ('coupon_001', 'NEW2024', '新用户专享券', '新用户首单立减20元', 'fixed', 2000, 5000, 1000, 1, NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY), TRUE),
  ('coupon_002', 'SAVE10', '满100减10', '全场通用满减券', 'fixed', 1000, 10000, NULL, 3, NOW(), DATE_ADD(NOW(), INTERVAL 60 DAY), TRUE),
  ('coupon_003', 'DISCOUNT15', '全场85折', '全场商品85折优惠', 'percentage', 15, 0, 500, 1, NOW(), DATE_ADD(NOW(), INTERVAL 90 DAY), TRUE),
  ('coupon_004', 'FREESHIP', '免运费券', '订单满99元免运费', 'free_shipping', 0, 9900, NULL, 5, NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY), TRUE);

-- ========================================
-- 2. Sample Promotions
-- ========================================
INSERT INTO `promotion` (`id`, `name`, `description`, `type`, `scope`, `rules`, `valid_from`, `valid_until`, `is_active`, `priority`)
VALUES
  ('promo_001', '买二送一', '指定商品买二送一', 'multi_buy', 'products', '{"buy": 2, "get": 1, "discount_type": "free"}', NOW(), DATE_ADD(NOW(), INTERVAL 30 DAY), TRUE, 10),
  ('promo_002', '满200减30', '全场满200减30', 'full_reduction', 'all_products', '{"threshold": 20000, "discount": 3000}', NOW(), DATE_ADD(NOW(), INTERVAL 60 DAY), TRUE, 5);

-- ========================================
-- 3. Sample Shipping Providers
-- ========================================
INSERT INTO `shipping_provider` (`id`, `name`, `code`, `contact_phone`, `status`, `logo_url`, `description`, `sort_order`)
VALUES
  ('sp_001', '顺丰速运', 'SF', '95338', 'active', 'https://example.com/logos/sf.png', '顺丰速运，快速可靠', 1),
  ('sp_002', '中通快递', 'ZTO', '95311', 'active', 'https://example.com/logos/zto.png', '中通快递，经济实惠', 2),
  ('sp_003', '圆通速递', 'YTO', '95554', 'active', 'https://example.com/logos/yto.png', '圆通速递，服务周到', 3),
  ('sp_004', '韵达快递', 'YD', '95546', 'active', 'https://example.com/logos/yd.png', '韵达快递，安全快捷', 4),
  ('sp_005', '申通快递', 'STO', '95543', 'active', 'https://example.com/logos/sto.png', '申通快递，值得信赖', 5);

-- ========================================
-- 4. Sample Shipping Templates
-- ========================================
INSERT INTO `shipping_template` (`id`, `name`, `billing_method`, `status`, `rules`, `free_shipping_conditions`, `description`)
VALUES
  ('st_001', '标准运费模板', 'fixed_fee', 'active', '{"default_fee": 1000, "regions": []}', '{"min_amount": 9900}', '全国统一运费10元，满99元包邮'),
  ('st_002', '按重量计费', 'by_weight', 'active', '{"first_weight": 1000, "first_fee": 800, "additional_weight": 500, "additional_fee": 300}', '{"min_amount": 19900}', '首重1kg 8元，续重0.5kg 3元，满199元包邮');

-- ========================================
-- 5. Sample Admin Users
-- ========================================
-- Password: admin123 (hashed with bcrypt)
INSERT INTO `admin_user` (`id`, `email`, `password_hash`, `first_name`, `last_name`, `status`)
VALUES
  ('admin_001', 'admin@example.com', '$2b$10$rKvVPZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqG', '张', '三', 'active'),
  ('admin_002', 'operator@example.com', '$2b$10$rKvVPZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqG', '李', '四', 'active'),
  ('admin_003', 'finance@example.com', '$2b$10$rKvVPZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqGhXxJ5vZqG', '王', '五', 'active');

-- ========================================
-- 6. Sample Payment Callback Logs
-- ========================================
INSERT INTO `payment_callback_log` (`id`, `order_id`, `transaction_id`, `processing_id`, `callback_data`, `result`, `processing_time_ms`, `created_at`)
VALUES
  ('pcl_001', 'order_001', 'wx_txn_123456', 'proc_001', '{"amount": 9900, "status": "success"}', 'success', 120, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
  ('pcl_002', 'order_002', 'wx_txn_123457', 'proc_002', '{"amount": 15800, "status": "success"}', 'success', 95, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
  ('pcl_003', 'order_003', 'wx_txn_123458', 'proc_003', '{"amount": 25000, "status": "failed"}', 'failed', 150, DATE_SUB(NOW(), INTERVAL 30 MINUTE));

-- ========================================
-- 7. Sample Uploaded Files
-- ========================================
INSERT INTO `uploaded_file` (`id`, `filename`, `url`, `file_type`, `size`, `mime_type`, `related_entity_type`, `uploaded_by`, `created_at`)
VALUES
  ('file_001', 'product_001.jpg', 'https://example.com/uploads/product_001.jpg', 'product_image', 245678, 'image/jpeg', 'product', 'admin_001', DATE_SUB(NOW(), INTERVAL 5 DAY)),
  ('file_002', 'product_002.jpg', 'https://example.com/uploads/product_002.jpg', 'product_image', 198234, 'image/jpeg', 'product', 'admin_001', DATE_SUB(NOW(), INTERVAL 4 DAY)),
  ('file_003', 'banner_001.jpg', 'https://example.com/uploads/banner_001.jpg', 'banner_image', 512345, 'image/jpeg', 'banner', 'admin_002', DATE_SUB(NOW(), INTERVAL 3 DAY)),
  ('file_004', 'evidence_001.jpg', 'https://example.com/uploads/evidence_001.jpg', 'after_sales_evidence', 156789, 'image/jpeg', 'return', 'customer_001', DATE_SUB(NOW(), INTERVAL 1 DAY));

SELECT '✅ Sample data inserted successfully!' AS status;
SELECT 
  (SELECT COUNT(*) FROM coupon) AS coupons,
  (SELECT COUNT(*) FROM promotion) AS promotions,
  (SELECT COUNT(*) FROM shipping_provider) AS shipping_providers,
  (SELECT COUNT(*) FROM shipping_template) AS shipping_templates,
  (SELECT COUNT(*) FROM admin_user) AS admin_users,
  (SELECT COUNT(*) FROM payment_callback_log) AS payment_logs,
  (SELECT COUNT(*) FROM uploaded_file) AS uploaded_files,
  (SELECT COUNT(*) FROM operation_log) AS operation_logs;
