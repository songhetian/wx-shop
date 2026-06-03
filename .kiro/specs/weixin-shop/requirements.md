# 需求文档

## 引言

本文档定义了微信小程序商城（weixin-shop）的功能需求和验收标准。该系统是一个基于Medusa JS的统一商城解决方案，采用三端分离架构：

- **Medusa服务端**：提供纯API服务，负责所有电商核心逻辑（商品、订单、用户、支付等）
- **Web管理后台**：基于Ant Design Pro + React，调用Medusa API进行运营管理
- **微信小程序端**：基于Taro + React，调用Medusa API提供用户购物体验

系统支持内部员工和外部用户两类用户群体，提供完整的电商交易闭环，包括商品管理、订单处理、营销活动、支付集成、物流管理和售后服务。所有服务通过Docker容器化部署，统一读取.env配置文件。

## 术语表

- **System**: 微信小程序商城系统
- **Mini_Program**: 微信小程序端（用户端，基于Taro + React）
- **Admin_Portal**: Web管理后台（运营端，基于Ant Design Pro + React）
- **Medusa_Service**: Medusa服务端（纯API服务，提供所有电商核心功能）
- **Internal_User**: 内部员工用户
- **External_User**: 外部普通用户
- **Product**: 商品
- **SKU**: 商品库存单位（Stock Keeping Unit）
- **Order**: 订单
- **Cart**: 购物车
- **Coupon**: 优惠券
- **Payment_Gateway**: 微信支付网关
- **Logistics_Provider**: 物流服务商
- **After_Sales**: 售后服务
- **RBAC**: 基于角色的访问控制（Role-Based Access Control）
- **Docker**: 容器化部署工具
- **MySQL**: 关系型数据库（Medusa数据存储）
- **Redis**: 缓存数据库（提升访问速度）
- **Message_Queue**: 消息队列（异步处理、削峰填谷）
- **Idempotency**: 幂等性（防止重复操作）
- **Debounce**: 防抖（延迟执行，合并频繁操作）
- **Throttle**: 节流（限制执行频率）
- **Distributed_Lock**: 分布式锁（防止并发冲突）

## 需求

### 需求 1: 用户身份管理

**用户故事:** 作为系统管理员，我希望系统能够区分内部员工和外部用户，以便提供差异化的服务和权限。

#### 验收标准

1. THE Medusa_Service SHALL 维护用户表中的 is_internal 字段标识用户身份（1=内部员工，0=外部用户）
2. WHEN 用户通过微信小程序授权登录时，THE Medusa_Service SHALL 生成 JWT Token 并返回用户身份信息
3. WHEN 管理员通过Admin_Portal导入内部员工手机号白名单时，THE Medusa_Service SHALL 自动标记匹配用户的 is_internal 字段为 1
4. THE Medusa_Service SHALL 根据用户身份返回对应的商品可见范围和价格信息
5. WHEN 用户身份发生变更时，THE Medusa_Service SHALL 在 200ms 内更新Redis缓存中的用户信息

### 需求 2: 用户认证与授权

**用户故事:** 作为用户，我希望能够通过微信一键登录，以便快速访问商城功能。

#### 验收标准

1. WHEN 用户在小程序端发起微信授权时，THE Mini_Program SHALL 调用微信授权接口获取用户信息，并将信息发送至Medusa_Service
2. WHEN 授权成功时，THE Medusa_Service SHALL 创建或更新用户记录并生成 JWT Token
3. THE Medusa_Service SHALL 将 JWT Token 的有效期设置为 7 天
4. WHEN Token 过期或无效时，THE Medusa_Service SHALL 返回 401 状态码，THE Mini_Program/Admin_Portal SHALL 引导用户重新登录
5. THE Admin_Portal SHALL 支持账号密码登录，调用Medusa_Service的/admin/auth接口，并在登录成功后接收包含角色权限的 JWT Token
6. WHEN 管理员登录失败超过 5 次时，THE Medusa_Service SHALL 锁定账号 30 分钟

### 需求 3: 商品管理

**用户故事:** 作为运营人员，我希望能够管理商品信息、SKU 和库存，以便向用户展示准确的商品数据。

#### 验收标准

1. THE Admin_Portal SHALL 调用Medusa_Service的/admin/products接口创建商品，包含标题、封面图、多图、简介、售价、划线价、分类、标签、可见范围
2. THE Medusa_Service SHALL 支持为每个商品配置多个 SKU（规格），每个 SKU 包含独立的价格、库存和编码
3. WHEN 商品创建或更新时，THE Medusa_Service SHALL 在 500ms 内同步更新 Redis 缓存
4. THE Admin_Portal SHALL 支持批量操作（上下架、改价、修改库存、删除、导出），通过调用Medusa_Service的批量API实现
5. THE Medusa_Service SHALL 根据用户身份过滤商品列表，仅返回用户可见的商品
6. WHEN 商品库存低于预警值时，THE Medusa_Service SHALL 向管理员发送库存预警通知
7. THE Medusa_Service SHALL 支持商品分类的一级和二级结构，THE Admin_Portal SHALL 提供拖拽排序界面

### 需求 4: 库存管理

**用户故事:** 作为系统，我需要准确管理商品库存，以便防止超卖和库存不一致。

#### 验收标准

1. WHEN 用户通过Mini_Program创建订单时，THE Medusa_Service SHALL 锁定对应 SKU 的库存数量
2. WHEN 订单支付成功时，THE Medusa_Service SHALL 扣减已锁定的库存
3. WHEN 订单取消或支付超时时，THE Medusa_Service SHALL 在 1 秒内释放锁定的库存
4. WHEN 售后退货完成时，THE Medusa_Service SHALL 恢复对应 SKU 的库存数量
5. THE Medusa_Service SHALL 使用MySQL数据库事务确保库存操作的原子性
6. WHEN 库存不足时，THE Medusa_Service SHALL 返回错误信息"商品库存不足"并阻止订单创建
7. THE Medusa_Service SHALL 记录所有库存变动日志（下单扣减、退款释放、手动修改），THE Admin_Portal SHALL 提供查询界面

### 需求 5: 购物车管理

**用户故事:** 作为用户，我希望能够将商品加入购物车并管理购物车内容，以便批量下单。

#### 验收标准

1. WHEN 用户点击"加入购物车"时，THE Mini_Program SHALL 调用Medusa_Service的/store/carts/:id/line-items接口，将商品信息（商品 ID、SKU ID、数量）存储到购物车
2. THE Medusa_Service SHALL 支持用户勾选/取消勾选购物车商品
3. THE Mini_Program SHALL 调用Medusa_Service接口实时计算选中商品的原价、折扣优惠、优惠券抵扣、运费和实付金额
4. THE Medusa_Service SHALL 支持用户调整购物车商品数量（加减）和删除商品
5. WHEN 购物车商品库存不足时，THE Medusa_Service SHALL 返回库存不足状态，THE Mini_Program SHALL 显示"库存不足"提示
6. THE Medusa_Service SHALL 使用 Redis 缓存购物车数据，缓存有效期为 7 天

### 需求 6: 订单创建与管理

**用户故事:** 作为用户，我希望能够创建订单并跟踪订单状态，以便完成购买流程。

#### 验收标准

1. WHEN 用户通过Mini_Program提交订单时，THE Medusa_Service SHALL 校验商品库存、用户权限和优惠规则
2. THE Medusa_Service SHALL 生成唯一的订单编号（格式：yyyyMMddHHmmss + 6位随机数）
3. THE Medusa_Service SHALL 锁定订单商品的库存并创建订单记录
4. THE Medusa_Service SHALL 计算订单金额（商品原价 → 多件折扣 → 优惠券抵扣 → 运费）
5. WHEN 订单创建成功时，THE Medusa_Service SHALL 返回订单信息，THE Mini_Program SHALL 引导用户支付
6. WHEN 订单超过 30 分钟未支付时，THE Medusa_Service SHALL 自动取消订单并释放库存
7. THE Admin_Portal SHALL 调用Medusa_Service的/admin/orders接口查询所有订单，并按状态、时间、用户身份、快递公司筛选
8. THE Admin_Portal SHALL 支持批量发货操作，调用Medusa_Service的/admin/orders/:id/fulfill接口录入物流单号和选择快递公司

### 需求 7: 支付集成

**用户故事:** 作为用户，我希望能够通过微信支付完成订单支付，以便快速完成交易。

#### 验收标准

1. WHEN 用户发起支付时，THE Mini_Program SHALL 调用Medusa_Service的支付接口，THE Medusa_Service SHALL 调用微信 JSAPI 支付接口生成支付参数
2. THE Mini_Program SHALL 使用微信支付参数调起微信支付界面
3. WHEN 支付成功时，THE Payment_Gateway SHALL 向 Medusa_Service 发送支付回调通知
4. WHEN 接收到支付回调时，THE Medusa_Service SHALL 校验回调参数的签名和订单状态
5. WHEN 回调校验通过时，THE Medusa_Service SHALL 更新订单状态为"已支付"并扣减库存
6. WHEN 支付失败时，THE Medusa_Service SHALL 允许用户重新发起支付
7. THE Mini_Program SHALL 调用Medusa_Service接口在个人中心展示用户的支付记录

### 需求 8: 营销管理

**用户故事:** 作为运营人员，我希望能够创建和管理营销活动，以便提升销售额和用户活跃度。

#### 验收标准

1. THE Admin_Portal SHALL 调用Medusa_Service接口创建优惠券，包含类型（无门槛券、满减券、品类券、单品券、折扣券）、面额、有效期、发放总量、每人限领、使用条件
2. THE Medusa_Service SHALL 支持按用户群体（内部/外部）或手机号批量发放优惠券
3. WHEN 用户通过Mini_Program领取优惠券时，THE Medusa_Service SHALL 校验领取条件和每人限领规则
4. THE Medusa_Service SHALL 支持创建多件折扣和满减活动，设置活动名称、有效期、参与商品、优惠规则
5. THE Medusa_Service SHALL 在订单计算时自动应用最优优惠组合
6. THE Admin_Portal SHALL 调用Medusa_Service接口配置优惠券与其他活动的叠加规则
7. THE Admin_Portal SHALL 提供拖拽排序界面管理首页 Banner、导航图标和推荐商品，通过Medusa_Service接口保存排序结果

### 需求 9: 物流管理

**用户故事:** 作为用户，我希望能够查询订单物流信息，以便了解商品配送进度。

#### 验收标准

1. THE Admin_Portal SHALL 调用Medusa_Service接口管理快递公司，包含新增、编辑、启用/停用、删除操作
2. THE Medusa_Service SHALL 为每个快递公司配置名称、编码、联系电话和物流 API 对接参数
3. WHEN 管理员通过Admin_Portal发货时，THE Admin_Portal SHALL 要求选择快递公司并录入物流单号，调用Medusa_Service的/admin/orders/:id/fulfill接口
4. WHEN 发货成功时，THE Medusa_Service SHALL 向用户发送物流通知（微信订阅消息）
5. WHEN 用户通过Mini_Program查询物流时，THE Medusa_Service SHALL 调用对应快递公司的 API 返回实时物流轨迹
6. THE Admin_Portal SHALL 调用Medusa_Service接口创建运费模板，设置配送地区、计费方式（按重量/件数/固定运费）、满额包邮条件
7. THE Medusa_Service SHALL 根据收货地址、商品重量/件数和运费模板计算订单运费

### 需求 10: 售后管理

**用户故事:** 作为用户，我希望能够申请售后服务，以便在商品有问题时获得退款或退货。

#### 验收标准

1. THE Mini_Program SHALL 调用Medusa_Service接口提交售后申请，包含售后类型（仅退款、退货退款）、原因、凭证图片、退款金额、说明
2. WHEN 用户申请退货时，THE Mini_Program SHALL 要求用户选择退货快递公司并填写退货单号
3. THE Admin_Portal SHALL 调用Medusa_Service接口审核售后申请，操作包含同意、拒绝（填写拒绝理由）
4. WHEN 售后审核通过时，THE Medusa_Service SHALL 向用户发送审核通知（微信订阅消息）
5. WHEN 管理员通过Admin_Portal确认收到退货时，THE Medusa_Service SHALL 触发退款流程
6. WHEN 退款成功时，THE Medusa_Service SHALL 更新订单状态、恢复库存并按规则退回优惠券
7. THE Medusa_Service SHALL 支持用户取消未审核的售后申请

### 需求 11: 用户管理

**用户故事:** 作为管理员，我希望能够管理用户信息和权限，以便控制用户访问和操作。

#### 验收标准

1. THE Admin_Portal SHALL 调用Medusa_Service的/admin/customers接口展示用户列表，包含头像、昵称、手机号（脱敏）、用户身份、注册时间、消费金额
2. THE Admin_Portal SHALL 支持按用户身份、注册时间、消费金额筛选用户
3. THE Admin_Portal SHALL 支持批量导入内部员工手机号白名单，调用Medusa_Service接口批量更新用户身份
4. THE Admin_Portal SHALL 调用Medusa_Service接口批量设置用户身份和禁用/启用用户
5. WHEN 用户被禁用时，THE Medusa_Service SHALL 阻止该用户登录小程序端
6. THE Admin_Portal SHALL 调用Medusa_Service接口查看用户详情，包含订单记录和售后记录

### 需求 12: 权限控制

**用户故事:** 作为系统管理员，我希望能够配置后台用户的角色和权限，以便控制不同人员的操作范围。

#### 验收标准

1. THE Medusa_Service SHALL 实现基于角色的访问控制（RBAC）模型
2. THE Admin_Portal SHALL 调用Medusa_Service接口创建角色，包含角色名称、描述和权限配置
3. THE Medusa_Service SHALL 支持三种预设角色：管理员（全权限）、运营（商品/营销/订单管理）、财务（订单对账/发票管理）
4. THE Admin_Portal SHALL 调用Medusa_Service接口为角色分配菜单权限和操作权限
5. WHEN 后台用户通过Admin_Portal访问页面或执行操作时，THE Medusa_Service SHALL 校验用户角色权限
6. WHEN 用户无权限时，THE Medusa_Service SHALL 返回 403 状态码，THE Admin_Portal SHALL 提示"无操作权限"
7. THE Admin_Portal SHALL 调用Medusa_Service接口创建后台账号并分配角色

### 需求 13: 消息通知

**用户故事:** 作为用户，我希望能够接收订单和物流相关的通知，以便及时了解订单状态。

#### 验收标准

1. WHEN 订单状态变更时（支付成功、发货、收货），THE Medusa_Service SHALL 向用户发送微信订阅消息
2. WHEN 物流状态更新时，THE Medusa_Service SHALL 向用户发送物流通知
3. WHEN 售后审核完成时，THE Medusa_Service SHALL 向用户发送审核结果通知
4. WHEN 优惠券即将过期时（提前 3 天），THE Medusa_Service SHALL 向用户发送到期提醒
5. WHEN 有新订单时，THE Medusa_Service SHALL 向管理员发送新订单提醒（通过Admin_Portal展示）
6. WHEN 有新售后申请时，THE Medusa_Service SHALL 向管理员发送售后提醒（通过Admin_Portal展示）

### 需求 14: 数据统计

**用户故事:** 作为运营人员，我希望能够查看销售数据和用户数据，以便分析业务情况和制定策略。

#### 验收标准

1. THE Admin_Portal SHALL 调用Medusa_Service接口展示核心数据：今日/昨日/本月销售额、订单量、用户量、商品销量
2. THE Admin_Portal SHALL 调用Medusa_Service接口展示销售额和订单量的近 7 天/30 天趋势图
3. THE Admin_Portal SHALL 调用Medusa_Service接口按日/周/月/年统计销售额、订单量、退款金额
4. THE Admin_Portal SHALL 调用Medusa_Service接口展示热销商品、滞销商品和库存预警商品
5. THE Admin_Portal SHALL 调用Medusa_Service接口展示新增用户、活跃用户、消费用户和内部/外部用户占比
6. THE Admin_Portal SHALL 调用Medusa_Service接口展示优惠券领取/使用/核销率和活动参与人数
7. THE Admin_Portal SHALL 调用Medusa_Service接口按快递公司统计发货量和物流异常率

### 需求 15: 系统配置

**用户故事:** 作为管理员，我希望能够配置系统基础信息，以便向用户展示正确的信息。

#### 验收标准

1. THE Admin_Portal SHALL 调用Medusa_Service接口配置客服电话、关于我们、隐私协议、售后规则
2. THE Admin_Portal SHALL 调用Medusa_Service接口配置定时任务的执行频率（超时订单关闭、库存预警、活动到期下架）
3. THE Medusa_Service SHALL 记录所有后台用户的操作日志，包含操作人、操作时间、操作内容、IP 地址
4. THE Admin_Portal SHALL 调用Medusa_Service接口查看和导出操作日志
5. THE Admin_Portal SHALL 调用Medusa_Service接口查看和删除上传的文件（商品图片、售后凭证）

### 需求 16: 性能要求

**用户故事:** 作为用户，我希望系统响应速度快，以便获得良好的使用体验。

#### 验收标准

1. THE Medusa_Service SHALL 确保单个 API 接口的响应时间不超过 500ms（P95）
2. THE Medusa_Service SHALL 支持至少 1000 QPS 的并发请求
3. THE Mini_Program SHALL 确保页面加载时间不超过 3 秒
4. THE Admin_Portal SHALL 确保页面加载时间不超过 2 秒
5. THE Medusa_Service SHALL 使用 Redis 缓存高频访问数据（商品信息、用户信息、优惠券）
6. THE Medusa_Service SHALL 为缓存设置合理的过期时间（商品信息 1 小时，用户信息 30 分钟）

### 需求 17: 安全要求

**用户故事:** 作为系统管理员，我希望系统能够保护用户数据和防止恶意攻击，以便确保系统安全。

#### 验收标准

1. THE Medusa_Service SHALL 对所有 API 接口实施频率限制（小程序端 60 次/分钟，管理后台 30 次/分钟）
2. WHEN 接口请求超过频率限制时，THE Medusa_Service SHALL 返回 429 状态码
3. THE Medusa_Service SHALL 对敏感数据进行脱敏处理（手机号显示为"138****5678"）
4. THE Medusa_Service SHALL 使用 HTTPS 协议加密数据传输
5. THE Medusa_Service SHALL 对用户密码使用 bcrypt 算法加密存储
6. THE Medusa_Service SHALL 校验所有接口请求的 JWT Token 有效性
7. THE Medusa_Service SHALL 防止 SQL 注入、XSS 攻击等常见安全漏洞

### 需求 18: 可用性要求

**用户故事:** 作为系统管理员，我希望系统能够稳定运行，以便为用户提供可靠的服务。

#### 验收标准

1. THE Medusa_Service SHALL 确保系统可用性达到 99.9%（每月停机时间不超过 43 分钟）
2. THE Medusa_Service SHALL 每日自动备份MySQL数据库数据
3. THE Medusa_Service SHALL 在MySQL数据库主节点故障时自动切换到从节点
4. THE Medusa_Service SHALL 记录所有系统异常日志，包含异常类型、堆栈信息、发生时间
5. THE Medusa_Service SHALL 在服务异常时向运维人员发送告警通知
6. THE Medusa_Service SHALL 支持服务的水平扩展（增加Docker容器节点）

### 需求 19: 兼容性要求

**用户故事:** 作为用户，我希望能够在不同设备和浏览器上正常使用系统，以便获得一致的体验。

#### 验收标准

1. THE Mini_Program SHALL 兼容微信基础库 2.30.0 及以上版本
2. THE Mini_Program SHALL 适配不同尺寸的手机和平板设备
3. THE Admin_Portal SHALL 兼容 Chrome、Edge、Firefox、Safari 浏览器的最新版本
4. THE Admin_Portal SHALL 支持 1920x1080 及以上分辨率的显示器
5. THE Medusa_Service SHALL 支持 MySQL 8.0 及以上版本
6. THE Medusa_Service SHALL 支持 Redis 7.0 及以上版本

### 需求 20: 部署要求

**用户故事:** 作为运维人员,我希望能够使用 Docker 容器化部署系统，以便简化部署流程和环境管理。

#### 验收标准

1. THE System SHALL 提供 Docker Compose 配置文件，支持一键启动所有服务（Medusa、MySQL、Redis、Admin_Portal、Mini_Program）
2. THE System SHALL 支持通过环境变量配置所有服务参数
3. THE System SHALL 将所有服务配置集中在根目录的 .env 文件中
4. THE System SHALL 使用 Docker 网络确保所有服务在同一网络下可通信
5. THE System SHALL 使用 Docker Volume 持久化MySQL数据库数据
6. THE Medusa_Service SHALL 支持通过 PM2 管理服务进程
7. THE System SHALL 使用 Nginx 作为反向代理服务器，代理Admin_Portal和Mini_Program的静态资源

## 正确性属性

以下属性用于后续的属性测试，确保系统核心功能的正确性。

### 属性 1: 库存一致性（不变量）

**描述:** 在任何操作序列后，商品的实际库存应等于初始库存减去已支付订单的商品数量加上已退货的商品数量。

**测试方法:** 生成随机的订单创建、支付、取消、退货操作序列，验证最终库存与预期一致。

### 属性 2: 订单金额计算（模型测试）

**描述:** 订单实付金额应等于商品原价应用折扣后减去优惠券抵扣再加上运费。

**测试方法:** 生成随机的商品组合、折扣规则、优惠券和运费，使用简单模型计算预期金额，与系统计算结果对比。

### 属性 3: 优惠券使用（幂等性）

**描述:** 同一优惠券在同一订单中多次应用应产生相同的折扣金额。

**测试方法:** 生成随机订单和优惠券，多次应用同一优惠券，验证折扣金额一致。

### 属性 4: 用户身份过滤（变形属性）

**描述:** 内部用户可见的商品数量应大于或等于外部用户可见的商品数量。

**测试方法:** 生成随机商品列表（包含不同可见范围），分别以内部和外部用户身份查询，验证数量关系。

### 属性 5: 支付回调幂等性（幂等性）

**描述:** 同一支付回调通知多次处理应只更新订单状态一次，不应重复扣减库存。

**测试方法:** 生成随机订单和支付回调，多次发送相同回调，验证订单状态和库存只变更一次。

### 属性 6: 购物车金额计算（往返属性）

**描述:** 购物车中选中商品的总金额应等于各商品单价乘以数量的总和（应用折扣前）。

**测试方法:** 生成随机购物车商品组合，验证总金额计算正确。

### 属性 7: 订单状态流转（状态机属性）

**描述:** 订单状态应按照预定义的状态机流转：待支付 → 待发货 → 运输中 → 已完成，不应出现非法状态转换。

**测试方法:** 生成随机订单操作序列，验证所有状态转换都是合法的。

### 属性 8: 库存锁定与释放（往返属性）

**描述:** 订单创建锁定库存后取消订单，库存应恢复到锁定前的数量。

**测试方法:** 生成随机订单创建和取消操作，验证库存恢复正确。

### 属性 9: 分布式锁正确性（并发安全属性）

**描述:** 在高并发场景下，分布式锁应确保同一资源同一时刻只有一个操作持有锁。

**测试方法:** 模拟多个并发请求同时获取同一SKU的库存锁，验证只有一个请求成功获取锁，其他请求等待或失败。

### 属性 10: 消息队列顺序性（顺序属性）

**描述:** 对于同一订单的操作消息，应按照发送顺序被消费处理。

**测试方法:** 生成同一订单的多个操作消息（创建→支付→发货），验证消费顺序与发送顺序一致。

### 属性 11: 幂等键唯一性（唯一性属性）

**描述:** 相同的幂等键在有效期内应始终返回相同的操作结果。

**测试方法:** 使用相同幂等键多次调用订单创建接口，验证返回的订单ID一致且数据库中只有一条订单记录。

### 属性 12: 缓存与数据库最终一致性（最终一致性属性）

**描述:** 在缓存更新失败的情况下，通过异步重试机制，缓存应最终与数据库保持一致。

**测试方法:** 模拟缓存删除失败场景，验证消息队列重试机制能够最终删除缓存，使下次查询从数据库加载最新数据。

### 需求 21: 配置解析器

**用户故事:** 作为开发人员，我希望系统能够解析环境配置文件，以便统一管理所有服务的配置参数。

#### 验收标准

1. THE Medusa_Service SHALL 解析根目录 .env 文件中的所有配置项（数据库连接、Redis连接、端口等）
2. WHEN .env 文件格式错误时，THE Medusa_Service SHALL 返回描述性错误信息
3. THE Medusa_Service SHALL 支持配置项的格式验证（端口号、URL、布尔值等）
4. THE System SHALL 提供配置格式化工具，将配置对象格式化为有效的 .env 文件格式
5. FOR ALL 有效的配置对象，解析后格式化再解析应产生等价的配置对象（往返属性）

### 需求 22: API 请求/响应序列化

**用户故事:** 作为开发人员，我希望系统能够正确序列化和反序列化 API 请求和响应数据，以便确保前后端数据交互的准确性。

#### 验收标准

1. WHEN Mini_Program或Admin_Portal发送 JSON 格式的请求时，THE Medusa_Service SHALL 解析请求体为对应的数据对象
2. WHEN 解析失败时，THE Medusa_Service SHALL 返回 400 状态码和具体的格式错误信息
3. THE Medusa_Service SHALL 将响应数据序列化为 JSON 格式（遵循Medusa标准响应格式：{data: {}, meta: {}}）
4. THE Medusa_Service SHALL 支持响应数据的格式化输出（用于调试）
5. FOR ALL 有效的数据对象，序列化后反序列化应产生等价的对象（往返属性）

### 需求 23: 前端防抖与节流

**用户故事:** 作为前端开发人员，我希望系统能够对高频操作进行防抖和节流处理，以便减少不必要的API请求和提升用户体验。

#### 验收标准

1. THE Mini_Program SHALL 对搜索框输入实施防抖处理，延迟 500ms 后发起搜索请求
2. THE Mini_Program SHALL 对购物车数量调整按钮实施节流处理，限制 1 秒内最多触发 1 次请求
3. THE Admin_Portal SHALL 对商品列表筛选条件变更实施防抖处理，延迟 300ms 后发起查询请求
4. THE Mini_Program SHALL 对"加入购物车"按钮实施防抖处理，防止用户快速点击导致重复添加
5. THE Admin_Portal SHALL 对批量操作按钮实施节流处理，限制 2 秒内最多触发 1 次请求
6. THE Mini_Program SHALL 对滚动加载（上拉加载更多）实施节流处理，限制 500ms 内最多触发 1 次请求
7. THE Admin_Portal SHALL 对拖拽排序操作实施防抖处理，延迟 1 秒后保存排序结果

### 需求 24: 接口幂等性保障

**用户故事:** 作为系统架构师，我希望关键接口具备幂等性，以便防止网络重试、用户重复点击等场景导致的重复操作。

#### 验收标准

1. THE Medusa_Service SHALL 为订单创建接口实现幂等性，使用唯一幂等键（idempotency_key）标识请求
2. WHEN 接收到相同幂等键的订单创建请求时，THE Medusa_Service SHALL 返回已存在的订单信息，不创建新订单
3. THE Medusa_Service SHALL 为支付接口实现幂等性，使用订单号作为幂等键
4. WHEN 接收到相同订单号的支付请求时，THE Medusa_Service SHALL 返回已存在的支付结果，不重复发起支付
5. THE Medusa_Service SHALL 为优惠券领取接口实现幂等性，使用用户ID+优惠券ID作为幂等键
6. WHEN 用户重复领取同一优惠券时，THE Medusa_Service SHALL 返回已领取状态，不重复发放
7. THE Medusa_Service SHALL 将幂等键及其对应的操作结果存储在Redis中，有效期为 24 小时
8. THE Medusa_Service SHALL 为售后申请接口实现幂等性，使用订单号+售后类型作为幂等键

### 需求 25: 消息队列与异步处理

**用户故事:** 作为系统架构师，我希望使用消息队列处理高并发和耗时操作，以便提升系统响应速度和处理能力。

#### 验收标准

1. THE Medusa_Service SHALL 集成消息队列系统（Redis Stream 或 RabbitMQ）用于异步任务处理
2. WHEN 订单支付成功时，THE Medusa_Service SHALL 将库存扣减任务发送到消息队列，异步处理
3. WHEN 订单创建成功时，THE Medusa_Service SHALL 将订单通知任务（微信订阅消息）发送到消息队列，异步发送
4. WHEN 批量发货操作触发时，THE Medusa_Service SHALL 将每个订单的发货任务发送到消息队列，逐个异步处理
5. THE Medusa_Service SHALL 为消息队列配置死信队列（DLQ），处理失败的消息自动进入死信队列
6. THE Medusa_Service SHALL 实现消息消费者的重试机制，失败任务最多重试 3 次
7. THE Medusa_Service SHALL 确保消息队列的消费者数量可动态扩展，支持水平扩展处理能力
8. THE Admin_Portal SHALL 提供消息队列监控界面，展示队列长度、消费速率、失败任务数量

### 需求 26: 分布式锁与并发控制

**用户故事:** 作为系统架构师，我希望使用分布式锁防止并发操作导致的数据不一致，以便确保关键业务的数据准确性。

#### 验收标准

1. THE Medusa_Service SHALL 使用Redis实现分布式锁机制
2. WHEN 多个用户同时购买同一SKU时，THE Medusa_Service SHALL 使用分布式锁（key: lock:sku:{sku_id}）确保库存扣减的原子性
3. WHEN 用户创建订单时，THE Medusa_Service SHALL 获取SKU库存锁，锁定时间为 5 秒
4. WHEN 分布式锁获取失败时，THE Medusa_Service SHALL 返回错误信息"系统繁忙，请稍后重试"
5. THE Medusa_Service SHALL 实现锁的自动续期机制，防止业务处理时间超过锁过期时间
6. THE Medusa_Service SHALL 确保锁的释放操作具备原子性，使用Lua脚本验证锁持有者身份后释放
7. WHEN 优惠券领取时，THE Medusa_Service SHALL 使用分布式锁（key: lock:coupon:{coupon_id}）防止超发
8. THE Medusa_Service SHALL 记录所有分布式锁的获取和释放日志，便于问题排查

### 需求 27: 订单流量削峰与限流

**用户故事:** 作为系统架构师，我希望在订单高峰期实施流量削峰和限流策略，以便保护系统稳定性和防止雪崩。

#### 验收标准

1. THE Medusa_Service SHALL 对订单创建接口实施令牌桶限流算法，限制每秒最多处理 100 个订单创建请求
2. WHEN 订单创建请求超过限流阈值时，THE Medusa_Service SHALL 将超出请求放入消息队列，延迟处理
3. THE Medusa_Service SHALL 为每个用户实施独立限流，单用户每分钟最多创建 5 个订单
4. WHEN 用户触发限流时，THE Mini_Program SHALL 显示友好提示"下单人数较多，请稍后再试"
5. THE Medusa_Service SHALL 实施动态限流策略，根据系统负载自动调整限流阈值
6. THE Medusa_Service SHALL 为秒杀活动实施专用限流策略，限制每秒最多处理 500 个请求
7. THE Admin_Portal SHALL 提供限流配置界面，支持运营人员动态调整限流参数
8. THE Medusa_Service SHALL 记录所有被限流的请求日志，包含用户ID、请求时间、限流原因

### 需求 28: 数据一致性保障

**用户故事:** 作为系统架构师，我希望在高并发场景下保障数据一致性，以便防止库存超卖、订单重复等问题。

#### 验收标准

1. THE Medusa_Service SHALL 使用MySQL事务隔离级别为READ_COMMITTED，防止脏读
2. WHEN 订单创建时，THE Medusa_Service SHALL 在同一事务中完成：库存锁定、订单创建、优惠券核销
3. WHEN 事务执行失败时，THE Medusa_Service SHALL 自动回滚所有操作，确保数据一致性
4. THE Medusa_Service SHALL 使用乐观锁机制更新库存，通过version字段防止并发更新冲突
5. WHEN 乐观锁更新失败时，THE Medusa_Service SHALL 自动重试最多 3 次
6. THE Medusa_Service SHALL 实现最终一致性机制，通过定时任务校验订单状态与库存状态的一致性
7. THE Medusa_Service SHALL 每小时执行一次数据一致性校验任务，发现不一致数据自动修复或告警
8. THE Medusa_Service SHALL 记录所有数据一致性异常日志，包含异常类型、影响范围、修复结果

### 需求 29: 缓存一致性与更新策略

**用户故事:** 作为系统架构师，我希望保障Redis缓存与MySQL数据库的一致性，以便防止用户看到过期数据。

#### 验收标准

1. THE Medusa_Service SHALL 采用"先更新数据库，再删除缓存"策略保障缓存一致性
2. WHEN 商品信息更新时，THE Medusa_Service SHALL 先更新MySQL数据，再删除Redis缓存
3. WHEN 缓存删除失败时，THE Medusa_Service SHALL 将删除任务发送到消息队列，异步重试
4. THE Medusa_Service SHALL 实现缓存预热机制，系统启动时自动加载热门商品数据到Redis
5. THE Medusa_Service SHALL 为缓存设置随机过期时间（基础时间±10%），防止缓存雪崩
6. THE Medusa_Service SHALL 实现缓存空值保护，防止缓存穿透攻击
7. WHEN 查询不存在的数据时，THE Medusa_Service SHALL 缓存空值（过期时间 5 分钟）
8. THE Medusa_Service SHALL 使用布隆过滤器（Bloom Filter）快速判断数据是否存在，减少数据库查询

### 需求 30: 支付回调幂等性增强

**用户故事:** 作为系统架构师，我希望增强支付回调的幂等性处理，以便防止微信支付重复回调导致的重复扣款或库存异常。

#### 验收标准

1. THE Medusa_Service SHALL 为每个支付回调请求生成唯一的处理ID（基于订单号+交易流水号）
2. WHEN 接收到支付回调时，THE Medusa_Service SHALL 先检查Redis中是否存在该处理ID
3. WHEN 处理ID已存在时，THE Medusa_Service SHALL 直接返回成功响应，不执行任何业务逻辑
4. WHEN 处理ID不存在时，THE Medusa_Service SHALL 使用分布式锁（key: lock:payment:{order_id}）确保单订单支付回调的串行处理
5. THE Medusa_Service SHALL 在支付回调处理完成后，将处理ID存储到Redis，有效期为 7 天
6. THE Medusa_Service SHALL 在数据库中记录每次支付回调的详细日志（回调时间、处理结果、订单状态变更）
7. WHEN 支付回调处理失败时，THE Medusa_Service SHALL 返回失败响应，触发微信支付重试机制
8. THE Medusa_Service SHALL 实现支付回调的超时保护，单次回调处理时间不超过 3 秒

