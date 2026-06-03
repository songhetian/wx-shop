# ========================================
# Web 管理后台 Dockerfile
# Admin Portal Dockerfile
# ========================================

FROM node:18-alpine

# 设置工作目录 / Set working directory
WORKDIR /app

# 复制 package 文件 / Copy package files
COPY package*.json ./

# 安装依赖 / Install dependencies
RUN npm ci

# 复制源代码 / Copy source code
COPY . .

# 暴露端口 / Expose port
EXPOSE 3000

# 启动命令 / Start command
CMD ["npm", "start"]
