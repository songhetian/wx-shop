# Web 管理后台 (Admin Portal)

基于 Ant Design Pro 的电商管理后台，提供完整的运营管理功能。

## 技术栈

- **React**: UI 框架
- **TypeScript**: 开发语言
- **Ant Design Pro**: UI 组件库
- **Umi**: 应用框架
- **Axios**: HTTP 客户端

## 功能模块

- 商品管理
- 订单管理
- 用户管理
- 营销活动管理
- 数据统计
- 系统配置

## 开发指南

### 安装依赖

```bash
npm install
```

### 运行开发服务器

```bash
npm start
```

### 构建生产版本

```bash
npm run build
```

### 代码检查

```bash
npm run lint
```

## 访问地址

开发环境: http://localhost:3001

## 默认账号

首次登录请使用 Medusa 后端创建的管理员账号。

## 注意事项

- 确保 Medusa 后端服务已启动
- 修改 `.env` 中的 `REACT_APP_MEDUSA_BACKEND_URL` 配置后端地址
