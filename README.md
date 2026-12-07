# Ops Agent Frontend

> 运维智能体前端：基于 Vue 3 + Vite + Element Plus 的对话工作台、服务指标、告警诊断、知识治理、通知渠道与 RBAC 管理后台。
>
> 前端只展示后端已授权的数据与操作；权限、数据范围、变更校验和最终可用性以后端服务端判定为准。

## 目录

- [主要功能](#主要功能)
- [技术栈](#技术栈)
- [架构与链路文档](#架构与链路文档)
- [页面与权限](#页面与权限)
- [本地运行](#本地运行)
- [项目结构](#项目结构)
- [测试与验证](#测试与验证)
- [当前边界与路线](#当前边界与路线)

## 主要功能

### 对话与知识

- 对话工作台：SSE 答案流、Markdown 渲染、知识引用、历史会话与追问上下文。
- 知识库：文档上传/在线创建、版本详情、分块预览、检索测试、命中与质量统计。
- 审核工作台：文档提交、部门/企业审核、案例确认与修订。

### 运维与告警

- 服务管理：服务登记、健康状态、负责人与环境信息。
- 指标监控：指标历史趋势与时间窗展示。
- 告警中心：事件列表、详情、认领、确认、恢复、静默、批量操作、未读提醒与汇总。
- 规则与值班：告警规则、升级策略、主/备值班成员。
- 通知渠道：邮件/Webhook 渠道配置、测试发送与投递记录。

### 权限与审计

- 登录态、用户资料、角色与权限点加载。
- 租户、部门、用户、角色权限管理页面。
- 操作审计日志查询。
- 路由守卫按权限码和平台管理员限制控制页面访问；按钮显示作为体验优化，不替代后端鉴权。

## 技术栈

版本以 `package.json` 为准，实际安装版本由 lock 文件锁定。

| 分类 | 技术 / 版本范围 |
| --- | --- |
| 框架 | Vue 3.5（Composition API / `<script setup>`） |
| 构建工具 | Vite 8 |
| UI 组件 | Element Plus 2.14、Element Plus Icons |
| 状态管理 | Pinia 4 |
| 路由 | Vue Router 4 |
| HTTP | Axios 1.20；聊天流式使用 Fetch + ReadableStream |
| 图表 | ECharts 6 |
| Markdown | markdown-it 15 |
| 测试 | Vitest 5、jsdom、Vue Test Utils、@vitest/coverage-v8 |
| 运行环境 | Node.js 22 LTS（符合依赖要求的最新补丁版本） |

前端不直接依赖 Spring AI、LangChain4j 或后端 AI 类型；所有接口通过 REST/SSE 契约对接。

## 架构与链路文档

后端仓库 `ops-ai-agent` 中已整理当前源码口径的文档：

| 文档 | 后端仓库路径 |
| --- | --- |
| 架构总览 | `docs/architecture/README.md` |
| 架构图 HTML | `docs/architecture/backend-architecture.html` |
| 功能链路索引 | `docs/flows/README.md` |
| 对话 RAG/工具链路 | `docs/flows/chat-rag-tool-flow.html` |
| 告警诊断闭环链路 | `docs/flows/alert-diagnosis-flow.html` |
| 知识入库审核链路 | `docs/flows/knowledge-ingest-review-flow.html` |
| RBAC 数据链路 | `docs/flows/rbac-tenant-dept-user-flow.html` |
| 服务诊断任务链路 | `docs/flows/service-diagnosis-task-flow.html` |
| 静态交互原型 | `docs/prototype/README.md` |
| 现状与路线 | `docs/plan/README.md` |

前端简化协作关系：

```text
浏览器 SPA
  ├─ views / components      # 页面与交互组件
  ├─ stores                  # 登录态、会话、告警等前端状态
  ├─ router                  # 路由守卫与权限码校验
  └─ api                     # Axios 封装、错误处理、SSE 解析
        │  REST / SSE + Bearer JWT
        ▼
后端 Ops Agent Core（MySQL / Elasticsearch / Redis / 模型服务）
```

## 页面与权限

| 路径 | 页面 | 路由限制 |
| --- | --- | --- |
| `/login` | 登录 | 未登录访问 |
| `/chat`、`/chat/history` | 对话与历史 | 页面未强制登录；业务请求仍受后端鉴权约束 |
| `/admin/home` | 管理后台首页 | 登录 |
| `/admin/services` | 服务管理 | `service:read` |
| `/admin/metrics` | 指标监控 | `service:read` |
| `/admin/alerts` | 告警事件 | `alert:read` |
| `/admin/alerts/:id` | 告警详情 | `alert:read` |
| `/admin/alert-rules` | 告警规则 | `alert:manage` |
| `/admin/oncall` | 值班管理 | `oncall:manage` |
| `/admin/knowledge` | 知识库 | `knowledge:read` |
| `/admin/review` | 审核工作台 | `knowledge:review` |
| `/admin/channels` | 通知渠道 | `notification:manage` |
| `/admin/audit` | 审计日志 | `audit:read` |
| `/admin/users` | 用户管理 | `user:manage` |
| `/admin/tenants` | 租户管理 | `tenant:manage` |
| `/admin/depts` | 部门管理 | `dept:read` |
| `/admin/roles` | 角色权限 | 仅平台管理员 |

旧路径 `/services`、`/metrics`、`/knowledge`、`/audit`、`/users` 已重定向到 `/admin/*` 对应页面。

## 本地运行

### 1. 前置条件

- Node.js 22 LTS
- 后端服务已按后端 README 启动在 `http://localhost:18080`
- 已准备 MySQL、Elasticsearch、Redis 与模型配置

### 2. 安装依赖并启动

```powershell
npm ci
npm run dev
```

开发服务器：`http://localhost:8888`。

`vite.config.js` 将 `/api` 代理到 `http://localhost:18080`，并固定端口 `8888`；端口被占用时会明确报错，不会自动切换。修改后端地址时同步调整代理配置与后端 CORS 白名单。

### 3. 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm run build` | 生产构建，输出 `dist/` |
| `npm run preview` | 本地预览生产构建产物 |
| `npm test` | 单次运行 Vitest 单元测试 |
| `npm run test:watch` | 监听模式运行测试 |
| `npm run test:coverage` | 生成覆盖率报告，输出 `coverage/` |

### 4. 生产部署

- 构建产物为静态文件，由 Nginx/CDN/网关托管。
- 生产环境需配置 `/api` 反向代理到后端服务，并为 SPA history 路由配置回退到 `index.html`。
- 环境相关后端地址不应硬编码到前端产物；通过部署期反向代理或网关统一处理。
- 前端不保存后端密钥；JWT 按当前浏览器存储策略管理，敏感操作仍由后端二次校验。

## 项目结构

```text
ops-agent-frontend/
├── src/
│   ├── api/              # 业务接口封装、统一请求、错误处理、SSE 解析
│   ├── components/
│   │   ├── layout/        # 对话与管理布局、导航
│   │   ├── chat/         # 消息、输入、工具/推理摘要等聊天组件
│   │   ├── common/       # 公共组件
│   │   └── service/ metrics/ auth/ user/
│   ├── views/
│   │   ├── Chat.vue / HistoryChat.vue
│   │   ├── ServiceManage.vue / Metrics.vue / AuditLog.vue / UserManage.vue
│   │   ├── admin/         # 首页、告警、规则、通知、值班
│   │   ├── knowledge/     # 文档、案例、检索、审核工作台
│   │   └── rbac/          # 租户、部门、角色
│   ├── stores/            # Pinia 状态：auth、chat、alert 等
│   ├── router/           # 路由与守卫
│   ├── styles/           # 全局样式
│   ├── utils/            # 会话分组、时间与通用工具
│   ├── App.vue
│   └── main.js
├── vite.config.js        # 别名、代理、测试与覆盖率配置
├── package.json
└── package-lock.json
```

## 测试与验证

- 提交前至少运行 `npm test` 与 `npm run build`；通过数量、覆盖率和构建结果以实际运行输出为准。
- 当前覆盖率配置主要采集 `src/utils` 与 `src/stores`，不代表页面交互或端到端链路已经覆盖。
- 新功能应验证：正常流程、无权限、接口失败、超时、取消/关闭流、刷新恢复；涉及写操作时补充重复提交、状态过期和结果未知场景。
- 页面链路验收应从入口走到最终结果，不能只验证组件渲染；后端返回空候选、部分失败、证据不足或结果未知时，前端必须如实展示，不能补成成功状态。

## 当前边界与路线

- 当前已有 Reasoning/ToolCall 类组件和消息字段，但完整的规划、工具执行、专家协作事件流仍以后端契约为准；不能仅凭组件宣称已实现 Agent 执行过程可视化。
- “停止生成”只终止当前聊天流，不等于取消后端持久化任务，也不代表已撤销外部变更。
- 当前尚无部署/回滚执行工作台、审批待办、任务中心、巡检计划编排或多 Agent 协作面板。
- 后续配套开发依赖后端接口契约；路线优先级见后端仓库 `docs/plan/roadmap.md`。

## 许可

本项目暂未指定开源许可证；如后端仓库补充 LICENSE，以前后端仓库各自声明为准。
