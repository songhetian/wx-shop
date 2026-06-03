# 微信小程序端 (Mini-Program)

基于 Taro + React 的微信小程序，提供完整的购物体验。

## 技术栈

- **Taro**: 跨端开发框架
- **React**: UI 框架
- **TypeScript**: 开发语言
- **Mobx**: 状态管理
- **Axios**: HTTP 客户端

## 功能模块

- 商品浏览和搜索
- 购物车管理
- 订单创建和支付
- 个人中心
- 售后服务
- 物流查询

## 开发指南

### 安装依赖

```bash
npm install
```

### 运行开发服务器

```bash
# 微信小程序
npm run dev:weapp

# H5
npm run dev:h5
```

### 构建生产版本

```bash
# 微信小程序
npm run build:weapp

# H5
npm run build:h5
```

### 代码检查

```bash
npm run lint
```

## 微信开发者工具

1. 下载并安装[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 打开微信开发者工具，导入项目目录 `dist`
3. 配置 AppID（在微信公众平台获取）

## 配置说明

修改 `src/config/index.ts` 中的配置：

- `API_URL`: Medusa 后端 API 地址
- `WECHAT_APP_ID`: 微信小程序 AppID

## 注意事项

- 确保 Medusa 后端服务已启动
- 开发环境需要配置合法域名或开启"不校验合法域名"
- 生产环境必须配置合法的服务器域名
