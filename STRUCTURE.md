# 项目结构说明 (Project Structure)

本文档详细说明了微信小程序商城项目的目录结构和文件组织。

## 根目录结构

```
weixin-shop/
├── .env                        # 环境变量配置文件（统一配置）
├── .env.example                # 环境变量示例文件
├── .gitignore                  # Git 忽略文件配置
├── .eslintrc.json              # ESLint 代码检查配置
├── .prettierrc.json            # Prettier 代码格式化配置
├── .prettierignore             # Prettier 忽略文件配置
├── commitlint.config.js        # Commitlint 提交信息规范配置
├── tsconfig.json               # TypeScript 根配置
├── package.json                # 根 package.json（工作区配置）
├── docker-compose.yml          # Docker Compose 开发环境配置
├── docker-compose.prod.yml     # Docker Compose 生产环境配置
├── Makefile                    # Make 命令配置
├── README.md                   # 项目说明文档
├── CHANGELOG.md                # 更新日志
├── LICENSE                     # 开源许可证
├── STRUCTURE.md                # 项目结构说明（本文件）
│
├── scripts/                    # 脚本目录
│   └── setup.sh               # 项目初始化脚本
│
├── docker/                     # Docker 配置目录
│   ├── mysql/                 # MySQL 配置
│   │   ├── conf.d/           # MySQL 配置文件
│   │   │   └── my.cnf        # MySQL 自定义配置
│   │   └── init/             # MySQL 初始化脚本
│   │       └── 01-init.sql   # 数据库初始化 SQL
│   │
│   ├── redis/                 # Redis 配置
│   │   └── redis.conf        # Redis 配置文件
│   │
│   └── nginx/                 # Nginx 配置
│       ├── nginx.conf        # Nginx 主配置
│       ├── conf.d/           # Nginx 站点配置
│       │   └── default.conf  # 默认站点配置
│       └── ssl/              # SSL 证书目录（需自行添加）
│
├── medusa-backend/            # Medusa 服务端
│   ├── src/                  # 源代码目录
│   │   ├── api/             # API 路由和控制器
│   │   ├── models/          # 数据模型
│   │   ├── repositories/    # 数据访问层
│   │   ├── services/        # 业务逻辑层
│   │   ├── subscribers/     # 事件订阅者
│   │   ├── migrations/      # 数据库迁移
│   │   ├── loaders/         # 加载器
│   │   └── utils/           # 工具函数
│   │
│   ├── medusa-config.js     # Medusa 配置文件
│   ├── tsconfig.json        # TypeScript 配置
│   ├── package.json         # 依赖配置
│   ├── Dockerfile           # 开发环境 Dockerfile
│   ├── Dockerfile.prod      # 生产环境 Dockerfile
│   ├── .dockerignore        # Docker 忽略文件
│   └── README.md            # 服务说明文档
│
├── admin-portal/              # Web 管理后台
│   ├── src/                  # 源代码目录
│   │   ├── pages/           # 页面组件
│   │   ├── components/      # 公共组件
│   │   ├── services/        # API 服务
│   │   ├── models/          # 数据模型
│   │   ├── utils/           # 工具函数
│   │   ├── config/          # 配置文件
│   │   └── assets/          # 静态资源
│   │
│   ├── config/              # Umi 配置
│   │   └── config.ts        # Umi 配置文件
│   │
│   ├── tsconfig.json        # TypeScript 配置
│   ├── package.json         # 依赖配置
│   ├── Dockerfile           # 开发环境 Dockerfile
│   ├── Dockerfile.prod      # 生产环境 Dockerfile
│   ├── .dockerignore        # Docker 忽略文件
│   └── README.md            # 服务说明文档
│
├── mini-program/              # 微信小程序端
│   ├── src/                  # 源代码目录
│   │   ├── pages/           # 页面组件
│   │   ├── components/      # 公共组件
│   │   ├── services/        # API 服务
│   │   ├── store/           # 状态管理
│   │   ├── utils/           # 工具函数
│   │   ├── config/          # 配置文件
│   │   └── assets/          # 静态资源
│   │
│   ├── config/              # Taro 配置
│   │   ├── index.js         # Taro 配置文件
│   │   ├── dev.js           # 开发环境配置
│   │   └── prod.js          # 生产环境配置
│   │
│   ├── tsconfig.json        # TypeScript 配置
│   ├── package.json         # 依赖配置
│   ├── project.config.json  # 微信小程序配置
│   ├── Dockerfile           # 开发环境 Dockerfile
│   ├── .dockerignore        # Docker 忽略文件
│   └── README.md            # 服务说明文档
│
└── .kiro/                     # Kiro 规范目录
    └── specs/                # 规范文档
        └── weixin-shop/      # 项目规范
            ├── requirements.md      # 需求文档
            ├── design.md           # 设计文档
            ├── tasks.md            # 任务列表
            ├── ui-specification.md # UI 规范
            └── .config.kiro        # 规范配置
```

## 目录说明

### 根目录文件

- **环境配置**: `.env`, `.env.example` - 统一的环境变量配置
- **代码规范**: `.eslintrc.json`, `.prettierrc.json`, `commitlint.config.js` - 代码质量和提交规范
- **TypeScript**: `tsconfig.json` - TypeScript 编译配置
- **Docker**: `docker-compose.yml`, `docker-compose.prod.yml` - 容器编排配置
- **工具**: `Makefile` - 便捷命令集合
- **文档**: `README.md`, `CHANGELOG.md`, `LICENSE`, `STRUCTURE.md` - 项目文档

### docker/ 目录

包含所有 Docker 相关的配置文件：

- **mysql/**: MySQL 数据库配置和初始化脚本
- **redis/**: Redis 缓存配置
- **nginx/**: Nginx 反向代理配置

### medusa-backend/ 目录

Medusa 服务端，提供所有电商核心 API：

- **src/api/**: RESTful API 路由和控制器
- **src/models/**: 数据库实体模型
- **src/repositories/**: 数据访问层（Repository 模式）
- **src/services/**: 业务逻辑层
- **src/subscribers/**: 事件订阅者（异步处理）
- **src/migrations/**: 数据库迁移文件
- **src/loaders/**: 应用加载器（初始化逻辑）

### admin-portal/ 目录

Web 管理后台，基于 Ant Design Pro：

- **src/pages/**: 页面组件（商品管理、订单管理等）
- **src/components/**: 可复用组件
- **src/services/**: API 调用服务
- **src/models/**: 数据模型和状态管理
- **config/**: Umi 框架配置

### mini-program/ 目录

微信小程序端，基于 Taro：

- **src/pages/**: 小程序页面
- **src/components/**: 可复用组件
- **src/services/**: API 调用服务
- **src/store/**: Mobx 状态管理
- **config/**: Taro 框架配置

### .kiro/ 目录

Kiro 规范文档目录，包含项目的需求、设计和任务文档。

## 数据流向

```
微信小程序端 (mini-program)
    ↓ HTTP Request
Nginx 反向代理
    ↓ Proxy Pass
Medusa 服务端 (medusa-backend)
    ↓ Query/Update
MySQL 数据库 + Redis 缓存
```

```
Web 管理后台 (admin-portal)
    ↓ HTTP Request
Nginx 反向代理
    ↓ Proxy Pass
Medusa 服务端 (medusa-backend)
    ↓ Query/Update
MySQL 数据库 + Redis 缓存
```

## 配置文件说明

### 环境变量 (.env)

所有服务共享同一个 `.env` 文件，包含：

- 数据库连接配置
- Redis 连接配置
- JWT 密钥配置
- 微信小程序配置
- 微信支付配置
- 其他服务配置

### Docker Compose

- `docker-compose.yml`: 开发环境配置，包含热重载
- `docker-compose.prod.yml`: 生产环境配置，优化性能和安全性

### TypeScript

- 根目录 `tsconfig.json`: 共享的 TypeScript 配置
- 各服务目录下的 `tsconfig.json`: 继承根配置并添加特定配置

## 开发工作流

1. **初始化项目**: `./scripts/setup.sh`
2. **启动开发环境**: `make dev`
3. **查看日志**: `make logs`
4. **运行测试**: `make test`
5. **代码检查**: `make lint`
6. **格式化代码**: `make format`
7. **停止服务**: `make stop`

## 部署工作流

1. **配置生产环境变量**: 编辑 `.env` 文件
2. **构建生产镜像**: `docker-compose -f docker-compose.prod.yml build`
3. **启动生产服务**: `docker-compose -f docker-compose.prod.yml up -d`
4. **运行数据库迁移**: `make db-migrate`
5. **初始化数据**: `make db-seed`

## 注意事项

1. **环境变量**: 生产环境必须修改默认密钥和密码
2. **SSL 证书**: 生产环境需要配置 HTTPS 证书
3. **数据备份**: 定期备份 MySQL 数据库
4. **日志管理**: 定期清理和归档日志文件
5. **监控告警**: 配置系统监控和告警机制
