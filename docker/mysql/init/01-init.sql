-- ========================================
-- 微信小程序商城 - 数据库初始化脚本
-- WeChat Mini-Program Shop - Database Initialization
-- ========================================

-- 设置字符集
SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

-- 创建数据库（如果不存在）
CREATE DATABASE IF NOT EXISTS medusa_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE medusa_db;

-- 授予用户权限
GRANT ALL PRIVILEGES ON medusa_db.* TO 'medusa_user'@'%';
FLUSH PRIVILEGES;

-- 创建索引优化表（Medusa 会自动创建表结构，这里只是预留）
-- Medusa will automatically create table structures, this is just a placeholder

SELECT 'Database initialization completed successfully!' AS status;
