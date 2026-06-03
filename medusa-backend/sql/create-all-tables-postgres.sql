-- ========================================
-- 微信小程序商城 - 完整数据库表创建脚本 (PostgreSQL)
-- WeChat Mini-Program Shop - Complete Database Schema (PostgreSQL)
-- ========================================

-- ========================================
-- 1. Payment Callback Log Table
-- ========================================
CREATE TABLE IF NOT EXISTS payment_callback_log (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  order_id VARCHAR(255) NOT NULL,
  transaction_id VARCHAR(255) NOT NULL,
  processing_id VARCHAR(255) NOT NULL,
  callback_data JSONB NOT NULL,
  result VARCHAR(50) NOT NULL,
  error_message TEXT NULL,
  processing_time_ms INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_callback_order_id ON payment_callback_log(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_callback_transaction_id ON payment_callback_log(transaction_id);
CREATE INDEX IF NOT EXISTS idx_payment_callback_processing_id ON payment_callback_log(processing_id);
CREATE INDEX IF NOT EXISTS idx_payment_callback_result ON payment_callback_log(result);
CREATE INDEX IF NOT EXISTS idx_payment_callback_created_at ON payment_callback_log(created_at);

COMMENT ON TABLE payment_callback_log IS '支付回调日志表';
COMMENT ON COLUMN payment_callback_log.order_id IS '订单ID';
COMMENT ON COLUMN payment_callback_log.transaction_id IS '交易流水号';
COMMENT ON COLUMN payment_callback_log.processing_id IS '处理ID（幂等键）';
COMMENT ON COLUMN payment_callback_log.callback_data IS '回调数据';
COMMENT ON COLUMN payment_callback_log.result IS '处理结果: success/failed';
COMMENT ON COLUMN payment_callback_log.error_message IS '错误信息';
COMMENT ON COLUMN payment_callback_log.processing_time_ms IS '处理时长(毫秒)';

-- ========================================
-- 2. Coupon Table
-- ========================================
CREATE TYPE coupon_type AS ENUM ('fixed', 'percentage', 'free_shipping');

CREATE TABLE IF NOT EXISTS coupon (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  type coupon_type NOT NULL,
  value INTEGER NOT NULL,
  minimum_amount INTEGER NOT NULL DEFAULT 0,
  maximum_amount INTEGER NULL,
  usage_limit INTEGER NULL,
  usage_count INTEGER NOT NULL DEFAULT 0,
  customer_usage_limit INTEGER NOT NULL DEFAULT 1,
  valid_from TIMESTAMP WITH TIME ZONE NULL,
  valid_until TIMESTAMP WITH TIME ZONE NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_stackable BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupon_code ON coupon(code);
CREATE INDEX IF NOT EXISTS idx_coupon_is_active ON coupon(is_active);
CREATE INDEX IF NOT EXISTS idx_coupon_valid_from ON coupon(valid_from);
CREATE INDEX IF NOT EXISTS idx_coupon_valid_until ON coupon(valid_until);

COMMENT ON TABLE coupon IS '优惠券表';
COMMENT ON COLUMN coupon.code IS '优惠券代码';
COMMENT ON COLUMN coupon.title IS '优惠券标题';
COMMENT ON COLUMN coupon.description IS '优惠券描述';
COMMENT ON COLUMN coupon.type IS '类型：固定金额/百分比/免运费';
COMMENT ON COLUMN coupon.value IS '优惠值（分或百分比）';
COMMENT ON COLUMN coupon.minimum_amount IS '最低消费金额（分）';
COMMENT ON COLUMN coupon.maximum_amount IS '最高优惠金额（分）';
COMMENT ON COLUMN coupon.usage_limit IS '总使用次数限制';
COMMENT ON COLUMN coupon.usage_count IS '已使用次数';
COMMENT ON COLUMN coupon.customer_usage_limit IS '每人限领次数';
COMMENT ON COLUMN coupon.valid_from IS '有效期开始';
COMMENT ON COLUMN coupon.valid_until IS '有效期结束';
COMMENT ON COLUMN coupon.is_active IS '是否启用';
COMMENT ON COLUMN coupon.is_stackable IS '是否可叠加';
COMMENT ON COLUMN coupon.metadata IS '额外元数据';

-- ========================================
-- 3. Customer Coupon Table
-- ========================================
CREATE TYPE customer_coupon_status AS ENUM ('available', 'used', 'expired');

CREATE TABLE IF NOT EXISTS customer_coupon (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  customer_id VARCHAR(255) NOT NULL,
  coupon_id VARCHAR(255) NOT NULL,
  status customer_coupon_status NOT NULL DEFAULT 'available',
  used_at TIMESTAMP WITH TIME ZONE NULL,
  order_id VARCHAR(255) NULL,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_coupon_customer_id ON customer_coupon(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_coupon_coupon_id ON customer_coupon(coupon_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_coupon_customer_coupon ON customer_coupon(customer_id, coupon_id);

COMMENT ON TABLE customer_coupon IS '用户优惠券表';
COMMENT ON COLUMN customer_coupon.customer_id IS '用户ID';
COMMENT ON COLUMN customer_coupon.coupon_id IS '优惠券ID';
COMMENT ON COLUMN customer_coupon.status IS '状态';
COMMENT ON COLUMN customer_coupon.used_at IS '使用时间';
COMMENT ON COLUMN customer_coupon.order_id IS '使用的订单ID';

-- ========================================
-- 4. Promotion Table
-- ========================================
CREATE TYPE promotion_type AS ENUM ('multi_buy', 'full_reduction');
CREATE TYPE promotion_scope AS ENUM ('all_products', 'category', 'products');

CREATE TABLE IF NOT EXISTS promotion (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  type promotion_type NOT NULL,
  scope promotion_scope NOT NULL,
  scope_data JSONB NULL,
  rules JSONB NOT NULL,
  valid_from TIMESTAMP WITH TIME ZONE NULL,
  valid_until TIMESTAMP WITH TIME ZONE NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_stackable_with_coupons BOOLEAN NOT NULL DEFAULT FALSE,
  priority INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_promotion_is_active ON promotion(is_active);
CREATE INDEX IF NOT EXISTS idx_promotion_type ON promotion(type);
CREATE INDEX IF NOT EXISTS idx_promotion_valid_from ON promotion(valid_from);
CREATE INDEX IF NOT EXISTS idx_promotion_valid_until ON promotion(valid_until);
CREATE INDEX IF NOT EXISTS idx_promotion_priority ON promotion(priority);

COMMENT ON TABLE promotion IS '促销活动表';
COMMENT ON COLUMN promotion.name IS '活动名称';
COMMENT ON COLUMN promotion.description IS '活动描述';
COMMENT ON COLUMN promotion.type IS '类型：多件折扣/满减';
COMMENT ON COLUMN promotion.scope IS '范围';
COMMENT ON COLUMN promotion.scope_data IS '范围数据';
COMMENT ON COLUMN promotion.rules IS '规则配置';
COMMENT ON COLUMN promotion.valid_from IS '有效期开始';
COMMENT ON COLUMN promotion.valid_until IS '有效期结束';
COMMENT ON COLUMN promotion.is_active IS '是否启用';
COMMENT ON COLUMN promotion.is_stackable_with_coupons IS '是否可与优惠券叠加';
COMMENT ON COLUMN promotion.priority IS '优先级';

-- ========================================
-- 5. Shipping Provider Table
-- ========================================
CREATE TYPE shipping_provider_status AS ENUM ('active', 'inactive');

CREATE TABLE IF NOT EXISTS shipping_provider (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  contact_phone VARCHAR(20) NULL,
  status shipping_provider_status NOT NULL DEFAULT 'active',
  api_config JSONB NULL,
  logo_url VARCHAR(500) NULL,
  description TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipping_provider_code ON shipping_provider(code);
CREATE INDEX IF NOT EXISTS idx_shipping_provider_status ON shipping_provider(status);

COMMENT ON TABLE shipping_provider IS '物流服务商表';
COMMENT ON COLUMN shipping_provider.name IS '物流公司名称';
COMMENT ON COLUMN shipping_provider.code IS '物流公司代码';
COMMENT ON COLUMN shipping_provider.contact_phone IS '联系电话';
COMMENT ON COLUMN shipping_provider.status IS '状态';
COMMENT ON COLUMN shipping_provider.api_config IS 'API配置';
COMMENT ON COLUMN shipping_provider.logo_url IS 'Logo URL';
COMMENT ON COLUMN shipping_provider.description IS '描述';
COMMENT ON COLUMN shipping_provider.sort_order IS '排序';

-- ========================================
-- 6. Shipping Template Table
-- ========================================
CREATE TYPE shipping_billing_method AS ENUM ('by_weight', 'by_quantity', 'fixed_fee');
CREATE TYPE shipping_template_status AS ENUM ('active', 'inactive');

CREATE TABLE IF NOT EXISTS shipping_template (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  billing_method shipping_billing_method NOT NULL DEFAULT 'fixed_fee',
  status shipping_template_status NOT NULL DEFAULT 'active',
  rules JSONB NOT NULL,
  free_shipping_conditions JSONB NULL,
  description TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipping_template_status ON shipping_template(status);

COMMENT ON TABLE shipping_template IS '运费模板表';
COMMENT ON COLUMN shipping_template.name IS '模板名称';
COMMENT ON COLUMN shipping_template.billing_method IS '计费方式';
COMMENT ON COLUMN shipping_template.status IS '状态';
COMMENT ON COLUMN shipping_template.rules IS '运费规则';
COMMENT ON COLUMN shipping_template.free_shipping_conditions IS '包邮条件';
COMMENT ON COLUMN shipping_template.description IS '描述';
COMMENT ON COLUMN shipping_template.sort_order IS '排序';

-- ========================================
-- 7. After Sales Request Table (renamed from return to avoid conflict with Medusa)
-- ========================================
CREATE TYPE after_sales_type AS ENUM ('refund_only', 'return_and_refund');
CREATE TYPE after_sales_status AS ENUM ('pending', 'approved', 'rejected', 'goods_returned', 'refunded', 'completed', 'cancelled');
CREATE TYPE after_sales_reason AS ENUM ('quality_issue', 'wrong_item', 'not_as_described', 'size_issue', 'changed_mind', 'other');

CREATE TABLE IF NOT EXISTS after_sales_request (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  order_id VARCHAR(255) NOT NULL,
  customer_id VARCHAR(255) NOT NULL,
  request_type after_sales_type NOT NULL,
  status after_sales_status NOT NULL DEFAULT 'pending',
  reason after_sales_reason NOT NULL,
  description TEXT NULL,
  evidence_images JSONB NULL,
  refund_amount INTEGER NOT NULL,
  return_shipping_provider_id VARCHAR(255) NULL,
  return_tracking_number VARCHAR(100) NULL,
  admin_note TEXT NULL,
  approved_by VARCHAR(255) NULL,
  approved_at TIMESTAMP WITH TIME ZONE NULL,
  rejected_at TIMESTAMP WITH TIME ZONE NULL,
  goods_returned_at TIMESTAMP WITH TIME ZONE NULL,
  refunded_at TIMESTAMP WITH TIME ZONE NULL,
  completed_at TIMESTAMP WITH TIME ZONE NULL,
  cancelled_at TIMESTAMP WITH TIME ZONE NULL,
  refund_transaction_id VARCHAR(255) NULL,
  inventory_restored BOOLEAN NOT NULL DEFAULT FALSE,
  coupon_returned BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_after_sales_order_id ON after_sales_request(order_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_customer_id ON after_sales_request(customer_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_status ON after_sales_request(status);
CREATE INDEX IF NOT EXISTS idx_after_sales_shipping_provider_id ON after_sales_request(return_shipping_provider_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_tracking_number ON after_sales_request(return_tracking_number);

COMMENT ON TABLE after_sales_request IS '售后申请表';
COMMENT ON COLUMN after_sales_request.order_id IS '订单ID';
COMMENT ON COLUMN after_sales_request.customer_id IS '用户ID';
COMMENT ON COLUMN after_sales_request.request_type IS '售后类型';
COMMENT ON COLUMN after_sales_request.status IS '状态';
COMMENT ON COLUMN after_sales_request.reason IS '原因';
COMMENT ON COLUMN after_sales_request.description IS '描述';
COMMENT ON COLUMN after_sales_request.evidence_images IS '凭证图片';
COMMENT ON COLUMN after_sales_request.refund_amount IS '退款金额（分）';
COMMENT ON COLUMN after_sales_request.return_shipping_provider_id IS '退货物流公司ID';
COMMENT ON COLUMN after_sales_request.return_tracking_number IS '退货物流单号';
COMMENT ON COLUMN after_sales_request.admin_note IS '管理员备注';
COMMENT ON COLUMN after_sales_request.approved_by IS '审核人';
COMMENT ON COLUMN after_sales_request.approved_at IS '审核时间';
COMMENT ON COLUMN after_sales_request.rejected_at IS '拒绝时间';
COMMENT ON COLUMN after_sales_request.goods_returned_at IS '收货时间';
COMMENT ON COLUMN after_sales_request.refunded_at IS '退款时间';
COMMENT ON COLUMN after_sales_request.completed_at IS '完成时间';
COMMENT ON COLUMN after_sales_request.cancelled_at IS '取消时间';
COMMENT ON COLUMN after_sales_request.refund_transaction_id IS '退款交易ID';
COMMENT ON COLUMN after_sales_request.inventory_restored IS '库存是否已恢复';
COMMENT ON COLUMN after_sales_request.coupon_returned IS '优惠券是否已退回';

-- ========================================
-- 8. After Sales Item Table (renamed from return_item)
-- ========================================
CREATE TABLE IF NOT EXISTS after_sales_item (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  after_sales_id VARCHAR(255) NOT NULL,
  item_id VARCHAR(255) NOT NULL,
  variant_id VARCHAR(255) NOT NULL,
  quantity INTEGER NOT NULL,
  title VARCHAR(255) NOT NULL,
  unit_price INTEGER NOT NULL,
  total INTEGER NOT NULL,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_after_sales_item_after_sales_id ON after_sales_item(after_sales_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_item_item_id ON after_sales_item(item_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_item_variant_id ON after_sales_item(variant_id);

COMMENT ON TABLE after_sales_item IS '售后商品明细表';
COMMENT ON COLUMN after_sales_item.after_sales_id IS '售后ID';
COMMENT ON COLUMN after_sales_item.item_id IS '订单商品ID';
COMMENT ON COLUMN after_sales_item.variant_id IS '商品规格ID';
COMMENT ON COLUMN after_sales_item.quantity IS '数量';
COMMENT ON COLUMN after_sales_item.title IS '商品标题';
COMMENT ON COLUMN after_sales_item.unit_price IS '单价（分）';
COMMENT ON COLUMN after_sales_item.total IS '小计（分）';

-- ========================================
-- 9. Role Table
-- ========================================
CREATE TABLE IF NOT EXISTS role (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT NULL,
  is_preset BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE role IS '角色表';
COMMENT ON COLUMN role.name IS '角色名称';
COMMENT ON COLUMN role.description IS '角色描述';
COMMENT ON COLUMN role.is_preset IS '是否预设角色';

-- ========================================
-- 10. Permission Table
-- ========================================
CREATE TABLE IF NOT EXISTS permission (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  resource VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,
  description TEXT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE permission IS '权限表';
COMMENT ON COLUMN permission.name IS '权限名称';
COMMENT ON COLUMN permission.resource IS '资源';
COMMENT ON COLUMN permission.action IS '操作';
COMMENT ON COLUMN permission.description IS '描述';

-- ========================================
-- 11. Role Permission Table
-- ========================================
CREATE TABLE IF NOT EXISTS role_permission (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  role_id VARCHAR(36) NOT NULL,
  permission_id VARCHAR(36) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_role_permission_role_id ON role_permission(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permission_permission_id ON role_permission(permission_id);

COMMENT ON TABLE role_permission IS '角色权限关联表';
COMMENT ON COLUMN role_permission.role_id IS '角色ID';
COMMENT ON COLUMN role_permission.permission_id IS '权限ID';

-- ========================================
-- 12. User Role Table
-- ========================================
CREATE TABLE IF NOT EXISTS user_role (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  role_id VARCHAR(36) NOT NULL,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_role_user_id ON user_role(user_id);
CREATE INDEX IF NOT EXISTS idx_user_role_role_id ON user_role(role_id);

COMMENT ON TABLE user_role IS '用户角色关联表';
COMMENT ON COLUMN user_role.user_id IS '用户ID';
COMMENT ON COLUMN user_role.role_id IS '角色ID';

-- ========================================
-- 13. Admin User Table
-- ========================================
CREATE TYPE admin_user_status AS ENUM ('active', 'disabled');

CREATE TABLE IF NOT EXISTS admin_user (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NULL,
  last_name VARCHAR(100) NULL,
  status admin_user_status NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMP WITH TIME ZONE NULL,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMP WITH TIME ZONE NULL,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_user_email ON admin_user(email);
CREATE INDEX IF NOT EXISTS idx_admin_user_status ON admin_user(status);

COMMENT ON TABLE admin_user IS '管理员用户表';
COMMENT ON COLUMN admin_user.email IS '邮箱';
COMMENT ON COLUMN admin_user.password_hash IS '密码哈希';
COMMENT ON COLUMN admin_user.first_name IS '名';
COMMENT ON COLUMN admin_user.last_name IS '姓';
COMMENT ON COLUMN admin_user.status IS '状态';
COMMENT ON COLUMN admin_user.last_login_at IS '最后登录时间';
COMMENT ON COLUMN admin_user.failed_login_attempts IS '失败登录次数';
COMMENT ON COLUMN admin_user.locked_until IS '锁定到期时间';

-- ========================================
-- 14. System Setting Table
-- ========================================
CREATE TYPE system_setting_category AS ENUM ('basic_info', 'scheduled_task', 'file_management', 'system');

CREATE TABLE IF NOT EXISTS system_setting (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  key VARCHAR(100) NOT NULL UNIQUE,
  value JSONB NOT NULL,
  category system_setting_category NOT NULL DEFAULT 'system',
  label VARCHAR(255) NULL,
  description TEXT NULL,
  is_editable BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_system_setting_key ON system_setting(key);
CREATE INDEX IF NOT EXISTS idx_system_setting_category ON system_setting(category);

COMMENT ON TABLE system_setting IS '系统设置表';
COMMENT ON COLUMN system_setting.key IS '配置键';
COMMENT ON COLUMN system_setting.value IS '配置值';
COMMENT ON COLUMN system_setting.category IS '分类';
COMMENT ON COLUMN system_setting.label IS '标签';
COMMENT ON COLUMN system_setting.description IS '描述';
COMMENT ON COLUMN system_setting.is_editable IS '是否可编辑';

-- ========================================
-- 15. Uploaded File Table
-- ========================================
CREATE TYPE uploaded_file_type AS ENUM ('product_image', 'after_sales_evidence', 'category_image', 'banner_image', 'other');

CREATE TABLE IF NOT EXISTS uploaded_file (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  url TEXT NOT NULL,
  file_type uploaded_file_type NOT NULL DEFAULT 'other',
  size BIGINT NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  related_entity_id VARCHAR(255) NULL,
  related_entity_type VARCHAR(50) NULL,
  uploaded_by VARCHAR(255) NULL,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_file_type ON uploaded_file(file_type);
CREATE INDEX IF NOT EXISTS idx_uploaded_file_related_entity ON uploaded_file(related_entity_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_file_uploaded_by ON uploaded_file(uploaded_by);

COMMENT ON TABLE uploaded_file IS '上传文件表';
COMMENT ON COLUMN uploaded_file.filename IS '文件名';
COMMENT ON COLUMN uploaded_file.url IS '文件URL';
COMMENT ON COLUMN uploaded_file.file_type IS '文件类型';
COMMENT ON COLUMN uploaded_file.size IS '文件大小（字节）';
COMMENT ON COLUMN uploaded_file.mime_type IS 'MIME类型';
COMMENT ON COLUMN uploaded_file.related_entity_id IS '关联实体ID';
COMMENT ON COLUMN uploaded_file.related_entity_type IS '关联实体类型';
COMMENT ON COLUMN uploaded_file.uploaded_by IS '上传者ID';

-- ========================================
-- 16. Operation Log Table
-- ========================================
CREATE TABLE IF NOT EXISTS operation_log (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  operator_id VARCHAR(255) NOT NULL,
  operator_name VARCHAR(255) NOT NULL,
  action VARCHAR(100) NOT NULL,
  resource VARCHAR(100) NOT NULL,
  description TEXT NULL,
  method VARCHAR(10) NOT NULL,
  path VARCHAR(500) NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  user_agent TEXT NULL,
  request_body JSONB NULL,
  status_code INTEGER NOT NULL,
  success BOOLEAN NOT NULL DEFAULT TRUE,
  error_message TEXT NULL,
  duration_ms INTEGER NOT NULL,
  metadata JSONB NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_operation_log_operator_id ON operation_log(operator_id);
CREATE INDEX IF NOT EXISTS idx_operation_log_action ON operation_log(action);
CREATE INDEX IF NOT EXISTS idx_operation_log_resource ON operation_log(resource);
CREATE INDEX IF NOT EXISTS idx_operation_log_created_at ON operation_log(created_at);
CREATE INDEX IF NOT EXISTS idx_operation_log_success ON operation_log(success);

COMMENT ON TABLE operation_log IS '操作日志表';
COMMENT ON COLUMN operation_log.operator_id IS '操作人ID';
COMMENT ON COLUMN operation_log.operator_name IS '操作人姓名';
COMMENT ON COLUMN operation_log.action IS '操作类型';
COMMENT ON COLUMN operation_log.resource IS '资源类型';
COMMENT ON COLUMN operation_log.description IS '操作描述';
COMMENT ON COLUMN operation_log.method IS 'HTTP方法';
COMMENT ON COLUMN operation_log.path IS '请求路径';
COMMENT ON COLUMN operation_log.ip_address IS 'IP地址';
COMMENT ON COLUMN operation_log.user_agent IS '用户代理';
COMMENT ON COLUMN operation_log.request_body IS '请求体';
COMMENT ON COLUMN operation_log.status_code IS 'HTTP状态码';
COMMENT ON COLUMN operation_log.success IS '是否成功';
COMMENT ON COLUMN operation_log.error_message IS '错误信息';
COMMENT ON COLUMN operation_log.duration_ms IS '执行时长(毫秒)';

SELECT '✅ All custom tables created successfully!' AS status;
