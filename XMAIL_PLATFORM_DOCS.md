### **“留言即服务”平台开发实施文档**

#### **1. 项目概述**

本文档旨在为“留言即服务（Comments as a Service）”平台提供一份详细的、可操作的开发路线图。项目目标是创建一个轻量级、无广告、尊重用户数据的嵌入式留言系统，服务于独立开发者、个人博客及小型网站，并具备SaaS商业化的潜力。

#### **2. 核心技术选型**

*   **后端**: Node.js + Express.js
*   **数据库**: PostgreSQL (用于核心数据存储)
*   **缓存/限流**: Redis
*   **数据库抽象层**: Prisma (提供类型安全的数据访问)
*   **前端 SDK**: 原生 JavaScript (确保最大兼容性)
*   **管理后台**: React / Vue.js (推荐使用现代前端框架)
*   **部署**: Docker / Docker Compose

---

### **3. 开发阶段与任务分解**

#### **阶段一：核心功能 MVP (Minimum Viable Product)**

**目标：实现最基础的留言发布与展示功能，完成核心闭环。**

*   **任务 1.1：项目初始化与数据库建模**
    *   [ ] **环境搭建**: 创建 `backend` 和 `frontend` 目录。
    *   [ ] **后端初始化**: 在 `backend` 目录中，执行 `npm init`，并安装 `express`, `cors`, `dotenv`。
    *   [ ] **集成Prisma**:
        *   [ ] 安装 Prisma CLI: `npm install prisma --save-dev`
        *   [ ] 初始化 Prisma: `npx prisma init --datasource-provider postgresql`
        *   [ ] 在 `backend/.env` 文件中配置 `DATABASE_URL`。
    *   [ ] **数据模型定义**: 在 `prisma/schema.prisma` 文件中定义数据模型。
        ```prisma
        model Site {
          id        String    @id @default(cuid())
          apiKey    String    @unique @default(cuid())
          name      String
          messages  Message[]
          createdAt DateTime  @default(now())
        }

        model Message {
          id        Int       @id @default(autoincrement())
          text      String
          site      Site      @relation(fields: [siteId], references: [id])
          siteId    String
          status    String    @default("approved") // pending, approved, rejected
          createdAt DateTime  @default(now())
        }
        ```
    *   [ ] **数据库迁移**: 运行 `npx prisma migrate dev --name init` 创建数据库表。
    *   [ ] **安装Prisma Client**: `npm install @prisma/client`。

*   **任务 1.2：核心 API 开发**
    *   [ ] **编写 API Key 验证中间件**: 创建一个 Express 中间件，用于从请求头 (`X-API-KEY`) 获取 `apiKey` 并验证其有效性。
    *   [ ] **实现 `POST /api/messages`**:
        *   接收 `text` 内容。
        *   通过中间件验证 `apiKey` 并获取对应的 `siteId`。
        *   使用 Prisma Client 将新留言写入数据库。
    *   [ ] **实现 `GET /api/messages`**:
        *   通过 URL 参数接收 `siteId`。
        *   从数据库中查询该 `siteId` 下所有状态为 `approved` 的留言。
        *   实现简单的分页功能 (e.g., `?page=1&limit=20`)。

*   **任务 1.3：前端嵌入式 JS SDK**
    *   [ ] **创建 `sdk.js`**: 编写一个独立的 JS 文件。
    *   [ ] **实现 `init` 函数**: SDK 需暴露一个全局 `init` 函数，接收 `siteId` 和 `selector` (挂载点) 作为参数。
    *   [ ] **动态渲染UI**: `init` 函数负责在 `selector` 内动态创建留言表单和留言列表的 HTML 结构。
    *   [ ] **功能实现**:
        *   调用 `GET /api/messages` 获取并展示留言列表。
        *   监听表单提交事件，调用 `POST /api/messages` 发送新留言，并在成功后刷新列表。

---

#### **阶段二：管理后台与安全增强**

**目标：为网站主提供管理能力，并加固系统以防滥用。**

*   **任务 2.1：管理后台 (网站主)**
    *   [ ] **技术选型**: 为管理后台选择一个前端框架 (如 React)。
    *   [ ] **用户认证**:
        *   为网站主创建用户体系 (可复用 `Site` 模型或新建 `User` 模型)。
        *   实现基于邮箱/密码的登录注册 API，使用 JWT 进行会话管理。
    *   [ ] **留言管理**:
        *   创建 API 端点，允许已登录的网站主管理其名下的留言 (获取列表、审核、删除)。
        *   在管理后台前端页面上，实现留言的展示、审核 (通过/屏蔽)、删除等操作。

*   **任务 2.2：反垃圾与安全**
    *   [ ] **速率限制**:
        *   安装 Redis: `npm install redis`。
        *   编写中间件，使用 Redis 记录每个 IP 在单位时间内的请求次数，超出则拒绝服务。
    *   [ ] **验证码集成**:
        *   选择一种验证码服务 (如 Google reCAPTCHA)。
        *   在前端 SDK 的提交表单中集成验证码。
        *   在后端 `POST /api/messages` 接口中，增加对验证码 `token` 的校验逻辑。
    *   [ ] **敏感词过滤**:
        *   安装一个敏感词库 (如 `bad-words`)。
        *   在创建留言时对 `text` 内容进行过滤，匹配成功则标记为 `pending` 等待审核。

---

#### **阶段三：增值服务与通知**

**目标：构建 SaaS 付费体系，并通过通知功能提升用户粘性。**

*   **任务 3.1：通知功能**
    *   [ ] **邮件通知**:
        *   集成一个邮件服务库 (如 `Nodemailer`)。
        *   当有新留言时，可配置异步发送邮件通知网站主。
    *   [ ] **Webhook 通知**:
        *   在 `Site` 模型中增加 `webhookUrl` 字段。
        *   当有新留言时，如果 `webhookUrl` 存在，则向该地址发送一个 POST 请求，推送留言内容 (可用于集成 Slack, Telegram 等)。

*   **任务 3.2：SaaS 计费与套餐**
    *   [ ] **设计套餐**: 在 `Site` 模型中增加 `plan` (e.g., `free`, `premium`) 和 `dailyMessageCount` 等字段。
    *   [ ] **功能限制**:
        *   编写中间件，在 `POST /api/messages` 时检查免费版用户的每日留言数是否超限。
        *   在代码中根据 `plan` 字段控制高级功能（如通知、自定义主题）的访问权限。
    *   [ ] **支付集成**:
        *   集成 Stripe 或 Lemon Squeezy 等支付平台。
        *   在管理后台创建“套餐与计费”页面，引导用户完成订阅支付。

---

#### **阶段四：部署与优化**

**目标：确保系统可以被轻松部署，并完成差异化定位。**

*   **任务 4.1：容器化与部署**
    *   [ ] **编写 `Dockerfile`**: 为后端 Node.js 应用编写 Dockerfile。
    *   [ ] **编写 `docker-compose.yml`**: 编排后端服务、PostgreSQL 和 Redis 容器，实现一键启动。
    *   [ ] **编写部署文档**: 提供清晰的自部署 (Self-Hosting) 指南。

*   **任务 4.2：差异化功能**
    *   [ ] **数据导出**: 在管理后台提供功能，允许网站主将自己的所有留言数据导出为 CSV 或 JSON 文件。
    *   [ ] **多语言支持 (i18n)**: 为前端 SDK 添加多语言支持，允许用户在 `init` 时传入 `lang` 参数来切换语言。
    *   [ ] **样式定制**: 允许用户在 `init` 时传入颜色、字体大小等参数，对留言组件进行基础的样式定制。
