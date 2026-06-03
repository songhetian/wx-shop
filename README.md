# 微信小程序商城 (WeChat Mini-Program Shop)

基于 Medusa JS 的三端分离电商系统，采用 Docker 容器化部署。

## 项目架构

```
weixin-shop/
├── medusa-backend/          # Medusa 服务端 (Node.js + TypeScript)
├── admin-portal/            # Web 管理后台 (Ant Design Pro + React + TypeScript)
├── mini-program/            # 微信小程序端 (Taro + React + TypeScript)
├── docker/                  # Docker 配置文件
│   ├── mysql/              # MySQL 配置和初始化脚本
│   ├── redis/              # Redis 配置
│   └── nginx/              # Nginx 配置
├── .env                     # 环境变量配置文件（统一配置）
├── .env.example             # 环境变量示例文件
└── docker-compose.yml       # Docker Compose 配置
```

## 技术栈

### 后端服务
- **Medusa JS**: 电商核心框架
- **Node.js**: 运行时环境
- **TypeScript**: 开发语言
- **MySQL 8.0**: 主数据库
- **Redis 7.0**: 缓存和消息队列
- **Express**: Web 框架

### 前端应用
- **Web 管理后台**: Ant Design Pro + React + TypeScript
- **微信小程序**: Taro + React + TypeScript

### 基础设施
- **Docker**: 容器化部署
- **Nginx**: 反向代理和负载均衡
- **PM2**: 进程管理（可选）

## 快速开始

### 前置要求

- Docker >= 20.10
- Docker Compose >= 2.0
- Node.js >= 18.x (本地开发)
- npm >= 9.x (本地开发)

### 1. 克隆项目

```bash
git clone <repository-url>
cd weixin-shop
```

### 2. 配置环境变量

```bash
# 复制环境变量示例文件
cp .env.example .env

# 编辑 .env 文件，填写实际配置
# 重点配置项：
# - 数据库密码 (DATABASE_PASSWORD)
# - JWT 密钥 (JWT_SECRET, COOKIE_SECRET)
# - 微信小程序配置 (WECHAT_APP_ID, WECHAT_APP_SECRET)
# - 微信支付配置 (WECHAT_MCH_ID, WECHAT_API_KEY)
```

### 3. 启动服务

```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

### 4. 访问应用

- **Medusa API**: http://localhost:9000
- **Web 管理后台**: http://localhost:3001
- **微信小程序开发工具**: http://localhost:3002

### 5. 初始化数据

```bash
# 进入 Medusa 容器
docker-compose exec medusa-backend sh

# 运行数据库迁移
npm run migrations run

# 创建管理员账号
npm run seed
```

## 开发指南

### 本地开发

#### Medusa 服务端

```bash
cd medusa-backend
npm install
npm run dev
```

#### Web 管理后台

```bash
cd admin-portal
npm install
npm start
```

#### 微信小程序

```bash
cd mini-program
npm install
npm run dev:weapp
```

### 代码规范

项目使用 TypeScript 进行开发，遵循以下规范：

- **ESLint**: 代码质量检查
- **Prettier**: 代码格式化
- **Husky**: Git 钩子管理
- **Commitlint**: 提交信息规范

### 运行测试

```bash
# 单元测试
npm run test:unit

# 属性测试
npm run test:property

# 集成测试
npm run test:integration

# 端到端测试
npm run test:e2e
```

## 部署指南

### 生产环境部署

1. **配置生产环境变量**

```bash
# 修改 .env 文件
NODE_ENV=production
DATABASE_PASSWORD=<strong-password>
JWT_SECRET=<strong-secret>
ENABLE_HTTPS=true
```

2. **构建生产镜像**

```bash
docker-compose -f docker-compose.prod.yml build
```

3. **启动生产服务**

```bash
docker-compose -f docker-compose.prod.yml up -d
```

4. **配置 SSL 证书**

将 SSL 证书文件放置在 `docker/nginx/ssl/` 目录下，并在 Nginx 配置中启用 HTTPS。

### 数据库备份

```bash
# 备份数据库
docker-compose exec mysql mysqldump -u root -p medusa_db > backup.sql

# 恢复数据库
docker-compose exec -T mysql mysql -u root -p medusa_db < backup.sql
```

## 项目文档

- [需求文档](.kiro/specs/weixin-shop/requirements.md)
- [设计文档](.kiro/specs/weixin-shop/design.md)
- [任务列表](.kiro/specs/weixin-shop/tasks.md)
- [UI 规范](.kiro/specs/weixin-shop/ui-specification.md)

## 常见问题

### 1. 数据库连接失败

检查 MySQL 容器是否正常运行：

```bash
docker-compose logs mysql
```

### 2. Redis 连接失败

检查 Redis 容器是否正常运行：

```bash
docker-compose logs redis
```

### 3. 端口冲突

修改 `.env` 文件中的端口配置，避免与本地服务冲突。

## 贡献指南

欢迎提交 Issue 和 Pull Request！

## 许可证

[MIT License](LICENSE)

## 联系方式

如有问题，请联系项目维护者。
