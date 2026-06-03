#!/bin/bash

# ========================================
# 微信小程序商城 - 初始化脚本
# WeChat Mini-Program Shop - Setup Script
# ========================================

set -e

echo "========================================="
echo "微信小程序商城 - 项目初始化"
echo "WeChat Mini-Program Shop - Project Setup"
echo "========================================="
echo ""

# 检查 Docker 是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker 未安装，请先安装 Docker"
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# 检查 Docker Compose 是否安装
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose 未安装，请先安装 Docker Compose"
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo "✅ Docker 和 Docker Compose 已安装"
echo "✅ Docker and Docker Compose are installed"
echo ""

# 检查 .env 文件是否存在
if [ ! -f .env ]; then
    echo "📝 创建 .env 文件 / Creating .env file..."
    cp .env.example .env
    echo "✅ .env 文件已创建，请编辑配置"
    echo "✅ .env file created. Please edit the configuration."
    echo ""
    echo "⚠️  重要配置项 / Important configuration items:"
    echo "   - DATABASE_PASSWORD"
    echo "   - JWT_SECRET"
    echo "   - COOKIE_SECRET"
    echo "   - WECHAT_APP_ID"
    echo "   - WECHAT_APP_SECRET"
    echo ""
    read -p "是否继续？(y/n) / Continue? (y/n): " -n 1 -r
    echo ""
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
else
    echo "✅ .env 文件已存在"
    echo "✅ .env file exists"
fi

echo ""
echo "🚀 启动 Docker 服务 / Starting Docker services..."
docker-compose up -d mysql redis

echo ""
echo "⏳ 等待数据库启动 / Waiting for database to start..."
sleep 10

# 检查 MySQL 是否就绪
until docker-compose exec -T mysql mysqladmin ping -h localhost --silent; do
    echo "⏳ 等待 MySQL 就绪 / Waiting for MySQL to be ready..."
    sleep 2
done

echo "✅ MySQL 已就绪"
echo "✅ MySQL is ready"

# 检查 Redis 是否就绪
until docker-compose exec -T redis redis-cli ping | grep -q PONG; do
    echo "⏳ 等待 Redis 就绪 / Waiting for Redis to be ready..."
    sleep 2
done

echo "✅ Redis 已就绪"
echo "✅ Redis is ready"

echo ""
echo "📦 安装根目录依赖 / Installing root dependencies..."
npm install

echo ""
echo "========================================="
echo "✅ 项目初始化完成！"
echo "✅ Project setup completed!"
echo "========================================="
echo ""
echo "下一步 / Next steps:"
echo ""
echo "1. 编辑 .env 文件，配置必要的环境变量"
echo "   Edit .env file and configure necessary environment variables"
echo ""
echo "2. 启动所有服务："
echo "   Start all services:"
echo "   make dev"
echo ""
echo "3. 运行数据库迁移："
echo "   Run database migrations:"
echo "   make db-migrate"
echo ""
echo "4. 初始化数据："
echo "   Seed database:"
echo "   make db-seed"
echo ""
echo "5. 访问应用："
echo "   Access applications:"
echo "   - Medusa API: http://localhost:9000"
echo "   - Admin Portal: http://localhost:3001"
echo "   - Mini-Program: http://localhost:3002"
echo ""
