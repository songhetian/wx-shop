# Medusa 服务端 (Medusa Backend)

基于 Medusa JS 的电商核心服务，提供完整的 RESTful API。

## 技术栈

- **Medusa JS**: 电商核心框架
- **Node.js 18+**: 运行时环境
- **TypeScript**: 开发语言
- **Express**: Web 框架
- **TypeORM**: ORM 框架
- **MySQL 8.0**: 数据库
- **Redis 7.0**: 缓存和消息队列

## 项目状态

✅ **Task 2.1 已完成**: Medusa项目初始化，TypeScript配置，MySQL和Redis连接配置，基础API路由结构

### 已实现功能

- [x] TypeScript项目配置
- [x] Medusa配置文件（medusa-config.js）
- [x] MySQL数据库连接配置
- [x] Redis缓存和消息队列配置
- [x] 基础API路由结构（Store、Admin、Custom）
- [x] 中间件（错误处理、日志、限流）
- [x] 工具函数（配置解析、验证、格式化）
- [x] Docker多阶段构建配置
- [x] 健康检查端点
- [x] 单元测试框架

## 目录结构

```
medusa-backend/
├── src/
│   ├── api/                    # API 路由和控制器
│   │   ├── routes/            # 路由定义
│   │   │   ├── store/        # 客户端路由（小程序）
│   │   │   ├── admin/        # 管理后台路由
│   │   │   └── custom/       # 自定义路由（Webhooks等）
│   │   └── middlewares/       # 中间件
│   │       ├── error-handler.ts  # 全局错误处理
│   │       ├── logger.ts         # 请求日志
│   │       └── rate-limiter.ts   # 限流
│   ├── models/                 # 数据模型（TypeORM实体）
│   ├── services/               # 业务逻辑服务
│   ├── repositories/           # 数据访问层
│   ├── subscribers/            # 事件订阅者
│   ├── loaders/                # 应用加载器
│   ├── utils/                  # 工具函数
│   │   ├── config.ts          # 配置解析
│   │   ├── validators.ts      # 验证函数
│   │   └── formatters.ts      # 格式化函数
│   ├── types/                  # TypeScript类型定义
│   └── index.ts                # 入口文件
├── medusa-config.js            # Medusa配置
├── tsconfig.json               # TypeScript配置
├── tsconfig.spec.json          # 测试TypeScript配置
├── package.json                # 依赖配置
├── Dockerfile                  # Docker镜像定义
├── .gitignore                  # Git忽略文件
├── SETUP.md                    # 详细设置指南
└── README.md                   # 本文件
```

## 快速开始

### 使用Docker（推荐）

```bash
# 从项目根目录启动所有服务
docker-compose up -d mysql redis
docker-compose up medusa-backend
```

### 手动安装

1. **安装依赖**
   ```bash
   cd medusa-backend
   npm install
   ```

2. **配置环境变量**
   
   确保根目录的 `.env` 文件包含正确的配置（已配置）

3. **运行数据库迁移**
   ```bash
   npm run migrations:run
   ```

4. **启动开发服务器**
   ```bash
   npm run dev
   ```

服务将在 `http://localhost:9000` 启动

## API端点

### Store API（客户端）

- `GET /store/health` - 健康检查
- `POST /store/auth/wechat` - 微信授权登录（待实现 Task 2.3）
- `POST /store/auth/refresh` - 刷新Token（待实现 Task 2.3）

### Admin API（管理后台）

- 管理后台API将在后续任务中实现

### 验证安装

```bash
# 检查健康状态
curl http://localhost:9000/store/health

# 预期响应
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "service": "medusa-backend",
  "version": "1.0.0"
}
```

## 开发指南

### 运行测试

```bash
# 运行所有测试
npm test

# 单元测试
npm run test:unit

# 集成测试
npm run test:integration

# 属性测试
npm run test:property
```

### 构建生产版本

```bash
# 构建TypeScript
npm run build

# 启动生产服务器
npm run start
```

### 数据库迁移

```bash
# 创建新迁移
npm run migrations:create AddCustomerFields

# 运行迁移
npm run migrations:run

# 回滚迁移
npm run migrations:revert
```

## 配置说明

### 数据库配置（MySQL）

```env
DATABASE_TYPE=mysql
DATABASE_HOST=mysql
DATABASE_PORT=3306
DATABASE_USERNAME=medusa_user
DATABASE_PASSWORD=medusa_password_change_this
DATABASE_NAME=medusa_db
```

### Redis配置

```env
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_URL=redis://redis:6379
```

### JWT配置

```env
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
COOKIE_SECRET=your-super-secret-cookie-key-change-this-in-production
```

## 下一步任务

- [ ] **Task 2.2**: 编写配置解析器的属性测试
- [ ] **Task 2.3**: 实现用户认证与授权系统
- [ ] **Task 2.4**: 编写用户认证的属性测试
- [ ] **Task 3.1**: 实现商品数据模型和API

## 技术特性

### 已实现

- ✅ TypeScript类型安全
- ✅ MySQL数据库连接池
- ✅ Redis缓存和消息队列
- ✅ 全局错误处理
- ✅ 请求日志记录
- ✅ 基础限流保护
- ✅ 健康检查端点
- ✅ Docker多阶段构建
- ✅ 配置解析和验证

### 待实现

- ⏳ 微信授权登录
- ⏳ JWT Token管理
- ⏳ RBAC权限控制
- ⏳ 商品管理
- ⏳ 订单处理
- ⏳ 支付集成

## 故障排查

详细的故障排查指南请参考 [SETUP.md](./SETUP.md)

常见问题：
- 端口占用：修改 `.env` 中的 `PORT` 配置
- 数据库连接失败：检查MySQL服务状态和凭据
- Redis连接失败：检查Redis服务状态
- TypeScript编译错误：运行 `npm run clean && npm install`

## 文档

- [详细设置指南](./SETUP.md)
- [源代码结构说明](./src/README.md)
- [设计文档](../.kiro/specs/weixin-shop/design.md)
- [需求文档](../.kiro/specs/weixin-shop/requirements.md)
- [任务列表](../.kiro/specs/weixin-shop/tasks.md)

## 注意事项

- 确保 MySQL 和 Redis 服务已启动
- 首次运行需要执行数据库迁移
- 生产环境请修改 JWT_SECRET 和 COOKIE_SECRET
- 使用Docker时，服务间通过Docker网络通信
