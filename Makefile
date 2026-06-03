# ========================================
# 微信小程序商城 - Makefile
# WeChat Mini-Program Shop - Makefile
# ========================================

.PHONY: help install dev stop restart logs clean build test lint format

# 默认目标 / Default target
help:
	@echo "微信小程序商城 - 可用命令 / WeChat Mini-Program Shop - Available Commands"
	@echo ""
	@echo "  make install      - 安装所有依赖 / Install all dependencies"
	@echo "  make dev          - 启动开发环境 / Start development environment"
	@echo "  make stop         - 停止所有服务 / Stop all services"
	@echo "  make restart      - 重启所有服务 / Restart all services"
	@echo "  make logs         - 查看服务日志 / View service logs"
	@echo "  make clean        - 清理构建文件 / Clean build files"
	@echo "  make build        - 构建所有服务 / Build all services"
	@echo "  make test         - 运行所有测试 / Run all tests"
	@echo "  make lint         - 代码检查 / Lint code"
	@echo "  make format       - 格式化代码 / Format code"
	@echo "  make db-migrate   - 运行数据库迁移 / Run database migrations"
	@echo "  make db-seed      - 初始化数据 / Seed database"
	@echo "  make db-backup    - 备份数据库 / Backup database"
	@echo ""

# 安装依赖 / Install dependencies
install:
	@echo "安装根目录依赖 / Installing root dependencies..."
	npm install
	@echo "安装完成 / Installation completed!"

# 启动开发环境 / Start development environment
dev:
	@echo "启动开发环境 / Starting development environment..."
	docker-compose up

# 后台启动开发环境 / Start development environment in detached mode
dev-detach:
	@echo "后台启动开发环境 / Starting development environment in detached mode..."
	docker-compose up -d
	@echo "服务已启动 / Services started!"
	@echo "查看日志: make logs / View logs: make logs"

# 停止所有服务 / Stop all services
stop:
	@echo "停止所有服务 / Stopping all services..."
	docker-compose down
	@echo "服务已停止 / Services stopped!"

# 重启所有服务 / Restart all services
restart:
	@echo "重启所有服务 / Restarting all services..."
	docker-compose restart
	@echo "服务已重启 / Services restarted!"

# 查看服务日志 / View service logs
logs:
	docker-compose logs -f

# 查看特定服务日志 / View specific service logs
logs-medusa:
	docker-compose logs -f medusa-backend

logs-admin:
	docker-compose logs -f admin-portal

logs-mini:
	docker-compose logs -f mini-program

logs-mysql:
	docker-compose logs -f mysql

logs-redis:
	docker-compose logs -f redis

# 清理构建文件 / Clean build files
clean:
	@echo "清理构建文件 / Cleaning build files..."
	rm -rf medusa-backend/dist
	rm -rf admin-portal/dist
	rm -rf mini-program/dist
	@echo "清理完成 / Cleaning completed!"

# 构建所有服务 / Build all services
build:
	@echo "构建所有服务 / Building all services..."
	docker-compose build
	@echo "构建完成 / Build completed!"

# 运行所有测试 / Run all tests
test:
	@echo "运行所有测试 / Running all tests..."
	npm run test

# 运行单元测试 / Run unit tests
test-unit:
	npm run test:unit

# 运行属性测试 / Run property tests
test-property:
	npm run test:property

# 运行集成测试 / Run integration tests
test-integration:
	npm run test:integration

# 代码检查 / Lint code
lint:
	@echo "代码检查 / Linting code..."
	npm run lint

# 格式化代码 / Format code
format:
	@echo "格式化代码 / Formatting code..."
	npm run format

# 运行数据库迁移 / Run database migrations
db-migrate:
	@echo "运行数据库迁移 / Running database migrations..."
	docker-compose exec medusa-backend npm run migrations run
	@echo "迁移完成 / Migration completed!"

# 初始化数据 / Seed database
db-seed:
	@echo "初始化数据 / Seeding database..."
	docker-compose exec medusa-backend npm run seed
	@echo "初始化完成 / Seeding completed!"

# 备份数据库 / Backup database
db-backup:
	@echo "备份数据库 / Backing up database..."
	docker-compose exec mysql mysqldump -u root -p$${DATABASE_PASSWORD} medusa_db > backup_$$(date +%Y%m%d_%H%M%S).sql
	@echo "备份完成 / Backup completed!"

# 进入容器 / Enter container
shell-medusa:
	docker-compose exec medusa-backend sh

shell-mysql:
	docker-compose exec mysql mysql -u root -p

shell-redis:
	docker-compose exec redis redis-cli

# 查看服务状态 / View service status
status:
	docker-compose ps

# 查看资源使用情况 / View resource usage
stats:
	docker stats
