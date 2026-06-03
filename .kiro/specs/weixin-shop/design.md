# 设计文档

## 概述

微信小程序商城（weixin-shop）是一个基于Medusa JS的统一商城解决方案，采用三端分离架构设计。系统支持内部员工和外部用户两类用户群体，提供完整的电商交易闭环，包括商品管理、订单处理、营销活动、支付集成、物流管理和售后服务。

### 系统架构概览

```mermaid
graph TB
    subgraph "客户端层"
        A[微信小程序端<br/>Taro + React]
        B[Web管理后台<br/>Ant Design Pro + React]
    end
    
    subgraph "网关层"
        C[Nginx反向代理]
    end
    
    subgraph "服务层"
        D[Medusa服务端<br/>Node.js + Express]
    end
    
    subgraph "数据层"
        E[MySQL 8.0<br/>主从复制]
        F[Redis 7.0<br/>缓存 + 分布式锁]
        G[消息队列<br/>Redis Stream]
    end
    
    subgraph "外部服务"
        H[微信支付API]
        I[物流API]
        J[微信订阅消息API]
    end
    
    A --> C
    B --> C
    C --> D
    D --> E
    D --> F
    D --> G
    D --> H
    D --> I
    D --> J
```

### 核心设计原则

1. **三端分离**: Medusa服务端提供纯API服务，前端通过RESTful API调用
2. **用户身份区分**: 支持内部员工和外部用户的差异化服务
3. **高可用性**: 数据库主从复制，Redis集群，服务水平扩展
4. **数据一致性**: 分布式锁、事务控制、最终一致性保障
5. **性能优化**: Redis缓存、消息队列异步处理、CDN加速
6. **安全防护**: JWT认证、接口限流、数据脱敏、HTTPS加密

## 架构设计

### 整体架构

系统采用微服务架构模式，通过Docker容器化部署，实现服务的独立部署和扩展。

#### 架构层次

1. **表现层（Presentation Layer）**
   - 微信小程序端：用户购物界面
   - Web管理后台：运营管理界面

2. **网关层（Gateway Layer）**
   - Nginx反向代理：负载均衡、静态资源服务
   - SSL终端：HTTPS加密

3. **业务层（Business Layer）**
   - Medusa服务端：电商核心业务逻辑
   - 认证授权：JWT Token管理
   - 业务规则引擎：营销规则、价格计算

4. **数据层（Data Layer）**
   - MySQL：持久化数据存储
   - Redis：缓存和分布式锁
   - 消息队列：异步任务处理

5. **集成层（Integration Layer）**
   - 微信支付：支付处理
   - 物流API：物流查询
   - 消息推送：订阅消息

### 服务拆分

#### Medusa核心服务

```mermaid
graph LR
    subgraph "Medusa Core Services"
        A[用户服务<br/>Customer Service]
        B[商品服务<br/>Product Service]
        C[订单服务<br/>Order Service]
        D[支付服务<br/>Payment Service]
        E[营销服务<br/>Promotion Service]
        F[物流服务<br/>Fulfillment Service]
        G[通知服务<br/>Notification Service]
    end
    
    A --> C
    B --> C
    C --> D
    E --> C
    C --> F
    C --> G
```

#### 服务职责

| 服务 | 职责 | 主要API |
|------|------|---------|
| 用户服务 | 用户认证、身份管理、权限控制 | `/auth`, `/customers`, `/admin/users` |
| 商品服务 | 商品管理、SKU管理、分类管理 | `/products`, `/admin/products`, `/categories` |
| 订单服务 | 订单创建、状态管理、购物车 | `/carts`, `/orders`, `/admin/orders` |
| 支付服务 | 支付处理、退款管理 | `/payments`, `/refunds` |
| 营销服务 | 优惠券、活动管理 | `/promotions`, `/coupons`, `/discounts` |
| 物流服务 | 发货管理、物流查询 | `/fulfillments`, `/shipping` |
| 通知服务 | 消息推送、订阅消息 | `/notifications`, `/messages` |

### 部署架构

#### Docker容器化部署

```yaml
# docker-compose.yml 结构
services:
  medusa-backend:
    image: medusa-backend:latest
    ports: ["9000:9000"]
    depends_on: [postgres, redis]
    
  admin-portal:
    image: admin-portal:latest
    ports: ["3001:3000"]
    
  mini-program:
    image: mini-program:latest
    ports: ["3002:3000"]
    
  nginx:
    image: nginx:alpine
    ports: ["80:80", "443:443"]
    depends_on: [medusa-backend, admin-portal]
    
  postgres:
    image: postgres:14
    volumes: ["postgres_data:/var/lib/postgresql/data"]
    
  redis:
    image: redis:7-alpine
    volumes: ["redis_data:/data"]
```

#### 网络拓扑

```mermaid
graph TB
    subgraph "外部网络"
        U1[用户设备]
        U2[管理员设备]
    end
    
    subgraph "DMZ区域"
        LB[负载均衡器<br/>Nginx]
    end
    
    subgraph "应用区域"
        APP1[Medusa实例1]
        APP2[Medusa实例2]
        WEB[Admin Portal]
    end
    
    subgraph "数据区域"
        DB1[MySQL主库]
        DB2[MySQL从库]
        CACHE[Redis集群]
    end
    
    U1 --> LB
    U2 --> LB
    LB --> APP1
    LB --> APP2
    LB --> WEB
    APP1 --> DB1
    APP2 --> DB1
    APP1 --> CACHE
    APP2 --> CACHE
    DB1 --> DB2
```

## 组件和接口

### 核心组件设计

#### 1. 用户认证组件

```typescript
interface AuthService {
  // 微信授权登录
  wechatAuth(code: string, userInfo: WechatUserInfo): Promise<AuthResult>
  
  // 管理员登录
  adminLogin(username: string, password: string): Promise<AuthResult>
  
  // Token验证
  verifyToken(token: string): Promise<UserContext>
  
  // 刷新Token
  refreshToken(refreshToken: string): Promise<AuthResult>
}

interface AuthResult {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: UserProfile
}

interface UserContext {
  userId: string
  isInternal: boolean
  roles: string[]
  permissions: string[]
}
```

#### 2. 商品管理组件

```typescript
interface ProductService {
  // 创建商品
  createProduct(product: CreateProductDto): Promise<Product>
  
  // 更新商品
  updateProduct(id: string, updates: UpdateProductDto): Promise<Product>
  
  // 获取商品列表（支持用户身份过滤）
  getProducts(filters: ProductFilters, userContext: UserContext): Promise<ProductList>
  
  // 批量操作
  batchOperation(operation: BatchOperation): Promise<BatchResult>
}

interface Product {
  id: string
  title: string
  description: string
  images: string[]
  variants: ProductVariant[]
  categories: Category[]
  visibility: 'public' | 'internal' | 'private'
  status: 'draft' | 'published' | 'archived'
  createdAt: Date
  updatedAt: Date
}

interface ProductVariant {
  id: string
  sku: string
  title: string
  price: number
  compareAtPrice?: number
  inventory: number
  options: VariantOption[]
}
```

#### 3. 订单处理组件

```typescript
interface OrderService {
  // 创建订单
  createOrder(cart: Cart, shippingAddress: Address, idempotencyKey: string): Promise<Order>
  
  // 订单支付
  processPayment(orderId: string, paymentMethod: PaymentMethod): Promise<PaymentResult>
  
  // 订单履约
  fulfillOrder(orderId: string, fulfillment: FulfillmentData): Promise<Fulfillment>
  
  // 订单取消
  cancelOrder(orderId: string, reason: string): Promise<Order>
}

interface Order {
  id: string
  orderNumber: string
  customerId: string
  items: OrderItem[]
  subtotal: number
  discountTotal: number
  shippingTotal: number
  total: number
  status: OrderStatus
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  shippingAddress: Address
  createdAt: Date
}

type OrderStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed'
type PaymentStatus = 'pending' | 'paid' | 'refunded' | 'partially_refunded'
type FulfillmentStatus = 'not_fulfilled' | 'partially_fulfilled' | 'fulfilled' | 'shipped' | 'delivered'
```

#### 4. 库存管理组件

```typescript
interface InventoryService {
  // 库存锁定
  reserveInventory(items: ReservationItem[]): Promise<ReservationResult>
  
  // 库存释放
  releaseReservation(reservationId: string): Promise<void>
  
  // 库存扣减
  confirmReservation(reservationId: string): Promise<void>
  
  // 库存查询
  getInventoryLevels(variantIds: string[]): Promise<InventoryLevel[]>
}

interface ReservationItem {
  variantId: string
  quantity: number
}

interface ReservationResult {
  reservationId: string
  items: ReservedItem[]
  expiresAt: Date
}

interface ReservedItem {
  variantId: string
  quantityReserved: number
  quantityAvailable: number
}
```

#### 5. 缓存管理组件

```typescript
interface CacheService {
  // 基础缓存操作
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T, ttl?: number): Promise<void>
  del(key: string): Promise<void>
  
  // 分布式锁
  acquireLock(key: string, ttl: number): Promise<string | null>
  releaseLock(key: string, token: string): Promise<boolean>
  
  // 缓存模式
  getOrSet<T>(key: string, factory: () => Promise<T>, ttl?: number): Promise<T>
  
  // 缓存失效
  invalidatePattern(pattern: string): Promise<void>
}
```

### API接口设计

#### RESTful API规范

所有API遵循Medusa标准，使用统一的响应格式：

```typescript
interface ApiResponse<T> {
  data: T
  meta?: {
    count?: number
    offset?: number
    limit?: number
  }
}

interface ApiError {
  code: string
  message: string
  details?: any
}
```

#### 核心API端点

##### 1. 用户认证API

```http
POST /auth/wechat
Content-Type: application/json

{
  "code": "wx_auth_code",
  "userInfo": {
    "nickName": "用户昵称",
    "avatarUrl": "头像URL"
  }
}

Response:
{
  "data": {
    "accessToken": "jwt_token",
    "refreshToken": "refresh_token",
    "expiresIn": 604800,
    "user": {
      "id": "user_id",
      "nickname": "用户昵称",
      "avatar": "头像URL",
      "isInternal": false
    }
  }
}
```

##### 2. 商品查询API

```http
GET /store/products?limit=20&offset=0&category_id=cat_123
Authorization: Bearer jwt_token

Response:
{
  "data": {
    "products": [
      {
        "id": "prod_123",
        "title": "商品名称",
        "description": "商品描述",
        "thumbnail": "缩略图URL",
        "variants": [
          {
            "id": "variant_123",
            "title": "规格名称",
            "prices": [
              {
                "amount": 19900,
                "currency_code": "cny"
              }
            ],
            "inventory_quantity": 100
          }
        ]
      }
    ]
  },
  "meta": {
    "count": 50,
    "offset": 0,
    "limit": 20
  }
}
```

##### 3. 购物车API

```http
POST /store/carts/:id/line-items
Content-Type: application/json

{
  "variant_id": "variant_123",
  "quantity": 2
}

Response:
{
  "data": {
    "cart": {
      "id": "cart_123",
      "items": [
        {
          "id": "item_123",
          "variant_id": "variant_123",
          "quantity": 2,
          "unit_price": 19900,
          "total": 39800
        }
      ],
      "subtotal": 39800,
      "total": 39800
    }
  }
}
```

##### 4. 订单创建API

```http
POST /store/carts/:id/complete
Content-Type: application/json
Idempotency-Key: unique_key_123

{
  "shipping_address": {
    "first_name": "张",
    "last_name": "三",
    "phone": "13800138000",
    "address_1": "详细地址",
    "city": "北京市",
    "province": "北京市",
    "postal_code": "100000"
  }
}

Response:
{
  "data": {
    "order": {
      "id": "order_123",
      "display_id": 1001,
      "status": "pending",
      "payment_status": "awaiting",
      "total": 39800,
      "items": [...],
      "shipping_address": {...}
    }
  }
}
```

#### 管理后台API

##### 1. 商品管理API

```http
POST /admin/products
Authorization: Bearer admin_jwt_token
Content-Type: application/json

{
  "title": "新商品",
  "description": "商品描述",
  "images": ["image1.jpg", "image2.jpg"],
  "variants": [
    {
      "title": "默认规格",
      "sku": "SKU001",
      "prices": [{"amount": 19900, "currency_code": "cny"}],
      "inventory_quantity": 100
    }
  ],
  "categories": [{"id": "cat_123"}],
  "metadata": {
    "visibility": "public"
  }
}
```

##### 2. 订单管理API

```http
GET /admin/orders?status=pending&limit=20&offset=0
Authorization: Bearer admin_jwt_token

POST /admin/orders/:id/fulfill
Content-Type: application/json

{
  "items": [
    {
      "item_id": "item_123",
      "quantity": 2
    }
  ],
  "tracking_numbers": [
    {
      "tracking_number": "SF1234567890",
      "provider": "sf_express"
    }
  ]
}
```

### 消息队列接口

#### 异步任务处理

```typescript
interface MessageQueue {
  // 发布消息
  publish(topic: string, message: any, options?: PublishOptions): Promise<void>
  
  // 订阅消息
  subscribe(topic: string, handler: MessageHandler): Promise<void>
  
  // 批量处理
  publishBatch(messages: BatchMessage[]): Promise<void>
}

interface MessageHandler {
  (message: Message): Promise<void>
}

interface Message {
  id: string
  topic: string
  payload: any
  timestamp: Date
  retryCount: number
}
```

#### 消息主题定义

| 主题 | 描述 | 消息格式 |
|------|------|----------|
| `order.created` | 订单创建 | `{orderId, customerId, total}` |
| `order.paid` | 订单支付成功 | `{orderId, paymentId, amount}` |
| `inventory.reserved` | 库存锁定 | `{reservationId, items}` |
| `notification.send` | 发送通知 | `{type, recipient, content}` |
| `cache.invalidate` | 缓存失效 | `{pattern, keys}` |

## 数据模型

### 数据库设计

#### 核心实体关系图

```mermaid
erDiagram
    Customer ||--o{ Order : places
    Customer ||--o{ Cart : owns
    Customer ||--o{ CustomerCoupon : has
    
    Order ||--o{ OrderItem : contains
    Order ||--o{ Payment : has
    Order ||--o{ Fulfillment : has
    Order ||--o{ Return : has
    
    Product ||--o{ ProductVariant : has
    Product }|--|| ProductCategory : belongs_to
    ProductVariant ||--o{ OrderItem : ordered_as
    ProductVariant ||--o{ CartItem : added_as
    ProductVariant ||--o{ InventoryItem : tracked_by
    
    Cart ||--o{ CartItem : contains
    
    Coupon ||--o{ CustomerCoupon : issued_as
    Promotion ||--o{ PromotionRule : has
    
    Customer {
        string id PK
        string email
        string phone
        string nickname
        string avatar_url
        boolean is_internal
        datetime created_at
        datetime updated_at
    }
    
    Product {
        string id PK
        string title
        text description
        json images
        string status
        string visibility
        json metadata
        datetime created_at
        datetime updated_at
    }
    
    ProductVariant {
        string id PK
        string product_id FK
        string title
        string sku
        integer inventory_quantity
        boolean manage_inventory
        json options
        datetime created_at
        datetime updated_at
    }
    
    Order {
        string id PK
        integer display_id
        string customer_id FK
        string email
        string status
        string payment_status
        string fulfillment_status
        integer subtotal
        integer discount_total
        integer shipping_total
        integer total
        json shipping_address
        json billing_address
        json metadata
        datetime created_at
        datetime updated_at
    }
    
    OrderItem {
        string id PK
        string order_id FK
        string variant_id FK
        string title
        integer quantity
        integer unit_price
        integer total
        json metadata
    }
```

#### 数据表结构

##### 1. 用户表 (customers)

```sql
CREATE TABLE customers (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20) UNIQUE,
    nickname VARCHAR(100),
    avatar_url TEXT,
    is_internal BOOLEAN DEFAULT FALSE,
    status ENUM('active', 'inactive') DEFAULT 'active',
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_phone (phone),
    INDEX idx_is_internal (is_internal),
    INDEX idx_created_at (created_at)
);
```

##### 2. 商品表 (products)

```sql
CREATE TABLE products (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    subtitle VARCHAR(255),
    description TEXT,
    handle VARCHAR(255) UNIQUE,
    thumbnail VARCHAR(500),
    images JSON,
    status ENUM('draft', 'proposed', 'published', 'rejected') DEFAULT 'draft',
    visibility ENUM('public', 'internal', 'private') DEFAULT 'public',
    weight INTEGER,
    length INTEGER,
    height INTEGER,
    width INTEGER,
    hs_code VARCHAR(50),
    origin_country VARCHAR(2),
    material VARCHAR(255),
    collection_id VARCHAR(36),
    type_id VARCHAR(36),
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_status (status),
    INDEX idx_visibility (visibility),
    INDEX idx_collection_id (collection_id),
    INDEX idx_created_at (created_at),
    FULLTEXT idx_search (title, description)
);
```

##### 3. 商品规格表 (product_variants)

```sql
CREATE TABLE product_variants (
    id VARCHAR(36) PRIMARY KEY,
    product_id VARCHAR(36) NOT NULL,
    title VARCHAR(255) NOT NULL,
    sku VARCHAR(100) UNIQUE,
    barcode VARCHAR(100),
    ean VARCHAR(13),
    upc VARCHAR(12),
    inventory_quantity INTEGER DEFAULT 0,
    allow_backorder BOOLEAN DEFAULT FALSE,
    manage_inventory BOOLEAN DEFAULT TRUE,
    weight INTEGER,
    length INTEGER,
    height INTEGER,
    width INTEGER,
    hs_code VARCHAR(50),
    origin_country VARCHAR(2),
    material VARCHAR(255),
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    INDEX idx_product_id (product_id),
    INDEX idx_sku (sku),
    INDEX idx_inventory_quantity (inventory_quantity)
);
```

##### 4. 订单表 (orders)

```sql
CREATE TABLE orders (
    id VARCHAR(36) PRIMARY KEY,
    display_id INTEGER AUTO_INCREMENT UNIQUE,
    customer_id VARCHAR(36),
    email VARCHAR(255),
    billing_address_id VARCHAR(36),
    shipping_address_id VARCHAR(36),
    region_id VARCHAR(36),
    currency_code VARCHAR(3) DEFAULT 'CNY',
    tax_rate DECIMAL(5,4),
    status ENUM('pending', 'completed', 'archived', 'canceled', 'requires_action') DEFAULT 'pending',
    fulfillment_status ENUM('not_fulfilled', 'partially_fulfilled', 'fulfilled', 'partially_shipped', 'shipped', 'partially_returned', 'returned', 'canceled', 'requires_action') DEFAULT 'not_fulfilled',
    payment_status ENUM('not_paid', 'awaiting', 'captured', 'partially_refunded', 'refunded', 'canceled', 'requires_action') DEFAULT 'not_paid',
    subtotal INTEGER NOT NULL,
    discount_total INTEGER DEFAULT 0,
    shipping_total INTEGER DEFAULT 0,
    gift_card_total INTEGER DEFAULT 0,
    tax_total INTEGER DEFAULT 0,
    refunded_total INTEGER DEFAULT 0,
    total INTEGER NOT NULL,
    refundable_amount INTEGER DEFAULT 0,
    idempotency_key VARCHAR(255),
    draft_order_id VARCHAR(36),
    no_notification BOOLEAN,
    external_id VARCHAR(255),
    sales_channel_id VARCHAR(36),
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_status (status),
    INDEX idx_payment_status (payment_status),
    INDEX idx_fulfillment_status (fulfillment_status),
    INDEX idx_created_at (created_at),
    INDEX idx_idempotency_key (idempotency_key)
);
```

##### 5. 购物车表 (carts)

```sql
CREATE TABLE carts (
    id VARCHAR(36) PRIMARY KEY,
    customer_id VARCHAR(36),
    email VARCHAR(255),
    billing_address_id VARCHAR(36),
    shipping_address_id VARCHAR(36),
    region_id VARCHAR(36),
    currency_code VARCHAR(3) DEFAULT 'CNY',
    subtotal INTEGER DEFAULT 0,
    discount_total INTEGER DEFAULT 0,
    shipping_total INTEGER DEFAULT 0,
    gift_card_total INTEGER DEFAULT 0,
    tax_total INTEGER DEFAULT 0,
    total INTEGER DEFAULT 0,
    completed_at TIMESTAMP NULL,
    payment_authorized_at TIMESTAMP NULL,
    idempotency_key VARCHAR(255),
    context JSON,
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_completed_at (completed_at),
    INDEX idx_created_at (created_at)
);
```

##### 6. 优惠券表 (coupons)

```sql
CREATE TABLE coupons (
    id VARCHAR(36) PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    type ENUM('fixed', 'percentage', 'free_shipping') NOT NULL,
    value INTEGER NOT NULL,
    minimum_amount INTEGER DEFAULT 0,
    maximum_amount INTEGER,
    usage_limit INTEGER,
    usage_count INTEGER DEFAULT 0,
    customer_usage_limit INTEGER DEFAULT 1,
    valid_from TIMESTAMP,
    valid_until TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    is_stackable BOOLEAN DEFAULT FALSE,
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_code (code),
    INDEX idx_is_active (is_active),
    INDEX idx_valid_from (valid_from),
    INDEX idx_valid_until (valid_until)
);
```

### 数据访问层设计

#### Repository模式

```typescript
interface BaseRepository<T> {
  findById(id: string): Promise<T | null>
  findMany(filters: any, options?: FindOptions): Promise<T[]>
  create(data: Partial<T>): Promise<T>
  update(id: string, data: Partial<T>): Promise<T>
  delete(id: string): Promise<void>
  count(filters: any): Promise<number>
}

interface ProductRepository extends BaseRepository<Product> {
  findByVisibility(visibility: string[], userContext: UserContext): Promise<Product[]>
  findByCategory(categoryId: string): Promise<Product[]>
  searchProducts(query: string, filters: ProductFilters): Promise<Product[]>
  updateInventory(variantId: string, quantity: number): Promise<void>
}

interface OrderRepository extends BaseRepository<Order> {
  findByCustomer(customerId: string): Promise<Order[]>
  findByStatus(status: OrderStatus[]): Promise<Order[]>
  findByDateRange(startDate: Date, endDate: Date): Promise<Order[]>
  updateStatus(orderId: string, status: OrderStatus): Promise<Order>
}
```

#### 数据访问优化

1. **连接池配置**
```typescript
const dbConfig = {
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  pool: {
    min: 5,
    max: 20,
    idle: 10000,
    acquire: 30000,
  },
  logging: process.env.NODE_ENV === 'development'
}
```

2. **查询优化**
```sql
-- 商品查询优化
SELECT p.*, pv.* 
FROM products p 
JOIN product_variants pv ON p.id = pv.product_id 
WHERE p.status = 'published' 
  AND p.visibility IN ('public', 'internal')
  AND pv.inventory_quantity > 0
ORDER BY p.created_at DESC
LIMIT 20 OFFSET 0;

-- 订单统计优化
SELECT 
  DATE(created_at) as order_date,
  COUNT(*) as order_count,
  SUM(total) as total_amount
FROM orders 
WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
  AND status = 'completed'
GROUP BY DATE(created_at)
ORDER BY order_date DESC;
```

3. **索引策略**
```sql
-- 复合索引
CREATE INDEX idx_products_status_visibility ON products(status, visibility);
CREATE INDEX idx_orders_customer_status ON orders(customer_id, status);
CREATE INDEX idx_variants_product_inventory ON product_variants(product_id, inventory_quantity);

-- 覆盖索引
CREATE INDEX idx_orders_summary ON orders(customer_id, status, total, created_at);
```

## 正确性属性

*属性是一个特征或行为，应该在系统的所有有效执行中保持为真——本质上是关于系统应该做什么的正式陈述。属性作为人类可读规范和机器可验证正确性保证之间的桥梁。*

基于需求文档中的验收标准分析，以下属性确保系统核心功能的正确性：

### 属性 1: 用户身份标识一致性

*对于任何* 用户记录，is_internal字段的值应该与用户的实际身份类型保持一致，且只能为0（外部用户）或1（内部员工）

**验证: 需求 1.1**

### 属性 2: JWT Token生成完整性

*对于任何* 有效的微信授权数据，JWT Token生成后应包含完整的用户身份信息，且Token格式符合JWT标准

**验证: 需求 1.2**

### 属性 3: 商品创建数据完整性

*对于任何* 商品创建请求，创建成功后的商品记录应包含所有必需字段（标题、价格、分类、可见范围），且数据与请求参数一致

**验证: 需求 3.1**

### 属性 4: 库存锁定原子性

*对于任何* 订单创建请求，库存锁定操作应该是原子的——要么完全成功锁定所有商品的库存，要么完全失败且不锁定任何库存

**验证: 需求 4.1**

### 属性 5: 库存扣减正确性

*对于任何* 支付成功的订单，库存扣减数量应该等于订单中对应SKU的购买数量，且扣减后的库存不能为负数

**验证: 需求 4.2**

### 属性 6: 库存释放往返性

*对于任何* 订单，创建时锁定库存然后取消订单，最终库存数量应该等于初始库存数量

**验证: 需求 4.3**

### 属性 7: 购物车数据一致性

*对于任何* 购物车添加操作，添加成功后购物车中的商品信息（商品ID、SKU ID、数量）应该与添加请求的参数完全一致

**验证: 需求 5.1**

### 属性 8: 订单校验完整性

*对于任何* 订单提交请求，系统应该校验所有必要条件（库存充足、用户权限有效、优惠规则正确），只有全部校验通过才能创建订单

**验证: 需求 6.1**

### 属性 9: 优惠券创建规则正确性

*对于任何* 优惠券创建请求，创建成功的优惠券应该包含所有必需字段，且优惠规则的逻辑验证正确（如满减条件、使用限制等）

**验证: 需求 8.1**

### 属性 10: 配置解析往返性

*对于任何* 有效的配置对象，序列化为.env格式后再解析，应该产生与原始配置对象等价的结果

**验证: 需求 21.1**

### 属性 11: JSON序列化往返性

*对于任何* 有效的数据对象，JSON序列化后再反序列化，应该产生与原始对象等价的结果

**验证: 需求 22.1**

### 属性 12: 接口幂等性保障

*对于任何* 带有相同幂等键的订单创建请求，无论调用多少次，都应该返回相同的订单结果，且数据库中只存在一条对应的订单记录

**验证: 需求 24.1**

### 属性 13: 分布式锁互斥性

*对于任何* 资源的分布式锁，在同一时刻只能有一个请求成功获取锁，其他并发请求应该等待或失败

**验证: 需求 26.1**

### 属性 14: 缓存数据库最终一致性

*对于任何* 数据更新操作，在缓存更新策略执行完成后，缓存中的数据应该与数据库中的数据保持一致

**验证: 需求 29.1**

### 属性 15: 支付回调幂等性增强

*对于任何* 相同的支付回调请求（相同订单号和交易流水号），无论接收多少次，都应该生成相同的处理ID，且只执行一次业务逻辑

**验证: 需求 30.1**

<function_calls>
<invoke name="prework">
<parameter name="featureName">weixin-shop

## 错误处理

### 错误分类与处理策略

#### 1. 业务错误处理

```typescript
enum BusinessErrorCode {
  INSUFFICIENT_INVENTORY = 'INSUFFICIENT_INVENTORY',
  INVALID_COUPON = 'INVALID_COUPON',
  ORDER_NOT_FOUND = 'ORDER_NOT_FOUND',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS',
  DUPLICATE_OPERATION = 'DUPLICATE_OPERATION'
}

class BusinessError extends Error {
  constructor(
    public code: BusinessErrorCode,
    public message: string,
    public details?: any
  ) {
    super(message)
    this.name = 'BusinessError'
  }
}

// 使用示例
if (variant.inventory_quantity < requestedQuantity) {
  throw new BusinessError(
    BusinessErrorCode.INSUFFICIENT_INVENTORY,
    '商品库存不足',
    { available: variant.inventory_quantity, requested: requestedQuantity }
  )
}
```

#### 2. 系统错误处理

```typescript
enum SystemErrorCode {
  DATABASE_CONNECTION_FAILED = 'DATABASE_CONNECTION_FAILED',
  REDIS_CONNECTION_FAILED = 'REDIS_CONNECTION_FAILED',
  EXTERNAL_API_TIMEOUT = 'EXTERNAL_API_TIMEOUT',
  MESSAGE_QUEUE_ERROR = 'MESSAGE_QUEUE_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR'
}

class SystemError extends Error {
  constructor(
    public code: SystemErrorCode,
    public message: string,
    public originalError?: Error
  ) {
    super(message)
    this.name = 'SystemError'
  }
}
```

#### 3. 全局错误处理中间件

```typescript
interface ErrorHandler {
  (error: Error, req: Request, res: Response, next: NextFunction): void
}

const globalErrorHandler: ErrorHandler = (error, req, res, next) => {
  // 记录错误日志
  logger.error('Global error handler', {
    error: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    userId: req.user?.id,
    timestamp: new Date().toISOString()
  })

  // 业务错误
  if (error instanceof BusinessError) {
    return res.status(400).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details
      }
    })
  }

  // 系统错误
  if (error instanceof SystemError) {
    return res.status(500).json({
      error: {
        code: error.code,
        message: '系统暂时不可用，请稍后重试'
      }
    })
  }

  // 未知错误
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: '服务器内部错误'
    }
  })
}
```

### 重试机制

#### 1. 指数退避重试

```typescript
interface RetryOptions {
  maxAttempts: number
  baseDelay: number
  maxDelay: number
  backoffFactor: number
}

async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  let lastError: Error
  
  for (let attempt = 1; attempt <= options.maxAttempts; attempt++) {
    try {
      return await operation()
    } catch (error) {
      lastError = error
      
      if (attempt === options.maxAttempts) {
        throw lastError
      }
      
      const delay = Math.min(
        options.baseDelay * Math.pow(options.backoffFactor, attempt - 1),
        options.maxDelay
      )
      
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }
  
  throw lastError
}

// 使用示例：外部API调用重试
const paymentResult = await withRetry(
  () => wechatPaymentAPI.createPayment(paymentData),
  {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 5000,
    backoffFactor: 2
  }
)
```

#### 2. 消息队列重试

```typescript
interface MessageRetryConfig {
  maxRetries: number
  retryDelays: number[]
  deadLetterQueue: string
}

class MessageProcessor {
  async processMessage(message: Message, config: MessageRetryConfig) {
    try {
      await this.handleMessage(message)
    } catch (error) {
      if (message.retryCount < config.maxRetries) {
        // 重试
        const delay = config.retryDelays[message.retryCount] || 60000
        await this.scheduleRetry(message, delay)
      } else {
        // 发送到死信队列
        await this.sendToDeadLetterQueue(message, config.deadLetterQueue)
      }
    }
  }
}
```

### 熔断器模式

```typescript
enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

class CircuitBreaker {
  private state = CircuitState.CLOSED
  private failureCount = 0
  private lastFailureTime = 0
  
  constructor(
    private failureThreshold: number,
    private recoveryTimeout: number,
    private monitoringPeriod: number
  ) {}
  
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      if (Date.now() - this.lastFailureTime > this.recoveryTimeout) {
        this.state = CircuitState.HALF_OPEN
      } else {
        throw new Error('Circuit breaker is OPEN')
      }
    }
    
    try {
      const result = await operation()
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure()
      throw error
    }
  }
  
  private onSuccess() {
    this.failureCount = 0
    this.state = CircuitState.CLOSED
  }
  
  private onFailure() {
    this.failureCount++
    this.lastFailureTime = Date.now()
    
    if (this.failureCount >= this.failureThreshold) {
      this.state = CircuitState.OPEN
    }
  }
}
```

## 测试策略

### 测试金字塔

```mermaid
graph TB
    subgraph "测试金字塔"
        A[端到端测试<br/>E2E Tests<br/>少量，关键业务流程]
        B[集成测试<br/>Integration Tests<br/>中等数量，服务间交互]
        C[单元测试<br/>Unit Tests<br/>大量，业务逻辑验证]
        D[属性测试<br/>Property Tests<br/>核心算法和数据处理]
    end
    
    A --> B
    B --> C
    C --> D
```

### 单元测试策略

#### 1. 业务逻辑测试

```typescript
// 订单金额计算测试
describe('OrderCalculationService', () => {
  it('should calculate order total correctly', () => {
    const items = [
      { price: 10000, quantity: 2 }, // ¥100.00 x 2
      { price: 5000, quantity: 1 }   // ¥50.00 x 1
    ]
    const discount = 2000 // ¥20.00 折扣
    const shipping = 1000 // ¥10.00 运费
    
    const total = calculateOrderTotal(items, discount, shipping)
    
    expect(total).toBe(23000) // ¥230.00
  })
  
  it('should apply coupon discount correctly', () => {
    const subtotal = 10000 // ¥100.00
    const coupon = { type: 'percentage', value: 10 } // 10% 折扣
    
    const discount = applyCouponDiscount(subtotal, coupon)
    
    expect(discount).toBe(1000) // ¥10.00
  })
})
```

#### 2. 数据访问层测试

```typescript
describe('ProductRepository', () => {
  let repository: ProductRepository
  let testDb: TestDatabase
  
  beforeEach(async () => {
    testDb = await createTestDatabase()
    repository = new ProductRepository(testDb)
  })
  
  afterEach(async () => {
    await testDb.cleanup()
  })
  
  it('should filter products by user visibility', async () => {
    // 准备测试数据
    await testDb.seed([
      { id: '1', title: 'Public Product', visibility: 'public' },
      { id: '2', title: 'Internal Product', visibility: 'internal' },
      { id: '3', title: 'Private Product', visibility: 'private' }
    ])
    
    // 外部用户只能看到公开商品
    const externalUserProducts = await repository.findByVisibility(
      ['public'],
      { isInternal: false }
    )
    expect(externalUserProducts).toHaveLength(1)
    expect(externalUserProducts[0].title).toBe('Public Product')
    
    // 内部用户可以看到公开和内部商品
    const internalUserProducts = await repository.findByVisibility(
      ['public', 'internal'],
      { isInternal: true }
    )
    expect(internalUserProducts).toHaveLength(2)
  })
})
```

### 属性测试实现

#### 1. 库存一致性属性测试

```typescript
import fc from 'fast-check'

describe('Inventory Consistency Properties', () => {
  it('Property 1: 库存锁定释放往返性', async () => {
    await fc.assert(fc.asyncProperty(
      fc.array(fc.record({
        variantId: fc.uuid(),
        quantity: fc.integer({ min: 1, max: 100 })
      }), { minLength: 1, maxLength: 10 }),
      async (orderItems) => {
        // 记录初始库存
        const initialInventory = new Map()
        for (const item of orderItems) {
          const inventory = await inventoryService.getInventoryLevel(item.variantId)
          initialInventory.set(item.variantId, inventory.quantity)
        }
        
        // 创建订单（锁定库存）
        const reservation = await inventoryService.reserveInventory(orderItems)
        
        // 取消订单（释放库存）
        await inventoryService.releaseReservation(reservation.id)
        
        // 验证库存恢复到初始状态
        for (const item of orderItems) {
          const finalInventory = await inventoryService.getInventoryLevel(item.variantId)
          const initialQty = initialInventory.get(item.variantId)
          expect(finalInventory.quantity).toBe(initialQty)
        }
      }
    ), { numRuns: 100 })
  })
})
```

#### 2. 订单金额计算属性测试

```typescript
describe('Order Calculation Properties', () => {
  it('Property 2: 订单金额计算正确性', async () => {
    await fc.assert(fc.property(
      fc.array(fc.record({
        price: fc.integer({ min: 100, max: 100000 }),
        quantity: fc.integer({ min: 1, max: 10 })
      }), { minLength: 1, maxLength: 5 }),
      fc.integer({ min: 0, max: 10000 }), // discount
      fc.integer({ min: 0, max: 2000 }),  // shipping
      (items, discount, shipping) => {
        const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
        const expectedTotal = Math.max(0, subtotal - discount + shipping)
        
        const calculatedTotal = calculateOrderTotal(items, discount, shipping)
        
        expect(calculatedTotal).toBe(expectedTotal)
        expect(calculatedTotal).toBeGreaterThanOrEqual(0)
      }
    ), { numRuns: 100 })
  })
})
```

#### 3. 配置解析往返性属性测试

```typescript
describe('Configuration Parsing Properties', () => {
  it('Property 10: 配置解析往返性', () => {
    fc.assert(fc.property(
      fc.record({
        DATABASE_URL: fc.webUrl(),
        REDIS_URL: fc.webUrl(),
        PORT: fc.integer({ min: 1000, max: 65535 }),
        JWT_SECRET: fc.string({ minLength: 32, maxLength: 64 }),
        NODE_ENV: fc.constantFrom('development', 'production', 'test')
      }),
      (config) => {
        // 序列化为 .env 格式
        const envString = formatConfigToEnv(config)
        
        // 解析回配置对象
        const parsedConfig = parseEnvToConfig(envString)
        
        // 验证往返一致性
        expect(parsedConfig).toEqual(config)
      }
    ), { numRuns: 100 })
  })
})
```

### 集成测试策略

#### 1. API集成测试

```typescript
describe('Product API Integration', () => {
  let app: Application
  let testDb: TestDatabase
  
  beforeAll(async () => {
    app = await createTestApp()
    testDb = await createTestDatabase()
  })
  
  afterAll(async () => {
    await testDb.cleanup()
    await app.close()
  })
  
  it('should create product with complete data', async () => {
    const productData = {
      title: '测试商品',
      description: '商品描述',
      variants: [
        {
          title: '默认规格',
          sku: 'TEST-001',
          price: 19900,
          inventory_quantity: 100
        }
      ],
      visibility: 'public'
    }
    
    const response = await request(app)
      .post('/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(productData)
      .expect(201)
    
    expect(response.body.data.product).toMatchObject({
      title: productData.title,
      description: productData.description,
      visibility: productData.visibility
    })
    
    expect(response.body.data.product.variants).toHaveLength(1)
    expect(response.body.data.product.variants[0]).toMatchObject({
      sku: 'TEST-001',
      inventory_quantity: 100
    })
  })
})
```

#### 2. 支付集成测试

```typescript
describe('Payment Integration', () => {
  it('should process wechat payment successfully', async () => {
    // 创建测试订单
    const order = await createTestOrder()
    
    // 模拟微信支付回调
    const paymentCallback = {
      out_trade_no: order.id,
      transaction_id: 'wx_test_transaction_123',
      total_fee: order.total,
      result_code: 'SUCCESS'
    }
    
    const response = await request(app)
      .post('/payments/wechat/callback')
      .send(paymentCallback)
      .expect(200)
    
    // 验证订单状态更新
    const updatedOrder = await orderService.findById(order.id)
    expect(updatedOrder.payment_status).toBe('paid')
    
    // 验证库存扣减
    for (const item of order.items) {
      const inventory = await inventoryService.getInventoryLevel(item.variant_id)
      expect(inventory.reserved_quantity).toBe(0)
    }
  })
})
```

### 端到端测试策略

#### 1. 关键业务流程测试

```typescript
describe('E2E: Complete Purchase Flow', () => {
  it('should complete full purchase journey', async () => {
    // 1. 用户登录
    await page.goto('/login')
    await page.click('[data-testid="wechat-login"]')
    await page.waitForSelector('[data-testid="user-avatar"]')
    
    // 2. 浏览商品
    await page.goto('/products')
    await page.click('[data-testid="product-card"]:first-child')
    
    // 3. 添加到购物车
    await page.click('[data-testid="add-to-cart"]')
    await page.waitForSelector('[data-testid="cart-success-toast"]')
    
    // 4. 查看购物车
    await page.click('[data-testid="cart-icon"]')
    await page.waitForSelector('[data-testid="cart-items"]')
    
    // 5. 结算订单
    await page.click('[data-testid="checkout-button"]')
    await page.fill('[data-testid="shipping-address"]', '测试地址')
    await page.click('[data-testid="submit-order"]')
    
    // 6. 支付订单
    await page.waitForSelector('[data-testid="payment-page"]')
    await page.click('[data-testid="wechat-pay"]')
    
    // 7. 验证订单完成
    await page.waitForSelector('[data-testid="order-success"]')
    const orderNumber = await page.textContent('[data-testid="order-number"]')
    expect(orderNumber).toMatch(/^\d{20}$/)
  })
})
```

### 性能测试策略

#### 1. 负载测试

```typescript
// 使用 Artillery.js 进行负载测试
const loadTestConfig = {
  config: {
    target: 'http://localhost:9000',
    phases: [
      { duration: 60, arrivalRate: 10 },  // 预热阶段
      { duration: 300, arrivalRate: 50 }, // 正常负载
      { duration: 120, arrivalRate: 100 } // 峰值负载
    ]
  },
  scenarios: [
    {
      name: 'Product Browsing',
      weight: 60,
      flow: [
        { get: { url: '/store/products' } },
        { get: { url: '/store/products/{{ $randomString() }}' } }
      ]
    },
    {
      name: 'Order Creation',
      weight: 30,
      flow: [
        { post: { url: '/store/carts', json: { items: [{ variant_id: '{{ $randomString() }}', quantity: 1 }] } } },
        { post: { url: '/store/carts/{{ cart_id }}/complete' } }
      ]
    }
  ]
}
```

#### 2. 压力测试

```bash
# 使用 k6 进行压力测试
import http from 'k6/http'
import { check } from 'k6'

export let options = {
  stages: [
    { duration: '2m', target: 100 },
    { duration: '5m', target: 100 },
    { duration: '2m', target: 200 },
    { duration: '5m', target: 200 },
    { duration: '2m', target: 0 }
  ]
}

export default function() {
  let response = http.get('http://localhost:9000/store/products')
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500
  })
}
```

### 测试数据管理

#### 1. 测试数据工厂

```typescript
class TestDataFactory {
  static createProduct(overrides: Partial<Product> = {}): Product {
    return {
      id: faker.datatype.uuid(),
      title: faker.commerce.productName(),
      description: faker.commerce.productDescription(),
      price: faker.datatype.number({ min: 1000, max: 100000 }),
      inventory_quantity: faker.datatype.number({ min: 0, max: 1000 }),
      visibility: faker.helpers.arrayElement(['public', 'internal', 'private']),
      status: 'published',
      created_at: faker.date.past(),
      ...overrides
    }
  }
  
  static createOrder(overrides: Partial<Order> = {}): Order {
    return {
      id: faker.datatype.uuid(),
      display_id: faker.datatype.number({ min: 1000, max: 9999 }),
      customer_id: faker.datatype.uuid(),
      status: 'pending',
      payment_status: 'awaiting',
      total: faker.datatype.number({ min: 1000, max: 100000 }),
      items: [this.createOrderItem()],
      created_at: faker.date.recent(),
      ...overrides
    }
  }
}
```

#### 2. 数据库种子数据

```typescript
class DatabaseSeeder {
  async seed() {
    // 创建测试用户
    await this.createUsers()
    
    // 创建商品分类
    await this.createCategories()
    
    // 创建测试商品
    await this.createProducts()
    
    // 创建优惠券
    await this.createCoupons()
  }
  
  private async createUsers() {
    const users = [
      TestDataFactory.createCustomer({ is_internal: false, email: 'external@test.com' }),
      TestDataFactory.createCustomer({ is_internal: true, email: 'internal@test.com' })
    ]
    
    await this.customerRepository.bulkCreate(users)
  }
}
```

### 测试环境配置

#### 1. 测试数据库配置

```typescript
// test.config.ts
export const testConfig = {
  database: {
    host: 'localhost',
    port: 5433, // 独立的测试数据库端口
    database: 'weixin_shop_test',
    username: 'test_user',
    password: 'test_password',
    logging: false,
    synchronize: true, // 测试环境自动同步表结构
    dropSchema: true   // 每次测试前清空数据
  },
  redis: {
    host: 'localhost',
    port: 6380, // 独立的测试Redis端口
    db: 1       // 使用独立的数据库
  }
}
```

#### 2. CI/CD测试流水线

```yaml
# .github/workflows/test.yml
name: Test Suite

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_DB: weixin_shop_test
          POSTGRES_USER: test_user
          POSTGRES_PASSWORD: test_password
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run unit tests
        run: npm run test:unit
      
      - name: Run property tests
        run: npm run test:property
      
      - name: Run integration tests
        run: npm run test:integration
        env:
          DATABASE_URL: postgresql://test_user:test_password@localhost:5432/weixin_shop_test
          REDIS_URL: redis://localhost:6379/1
      
      - name: Run E2E tests
        run: npm run test:e2e
      
      - name: Upload coverage reports
        uses: codecov/codecov-action@v3
```

通过这个全面的测试策略，我们确保了系统的可靠性、性能和正确性。测试覆盖了从单元级别的业务逻辑到端到端的用户流程，特别是通过属性测试验证了核心算法和数据处理的正确性。