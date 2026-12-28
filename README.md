# 折印 FOLDPRESS · Next.js 全栈缺陷修复题包

这是订单 19452 的完整题目包，面向 **Next.js App Router + TypeScript + SQLite 全栈缺陷修复** 评测。场景是一间虚构的社区小印坊「折印 FOLDPRESS」的接单跟单台：店主、印工、前台与顾客围绕工单、纸墨库存和取件联协作。

> 所有店名、员工、顾客、联系方式、工单、库存、查件码、备注和审计均为合成数据，仅用于验收、评测、AI 训练与改写加工。包内没有真实生产数据、有效凭证或个人隐私，也不接入真实收付款、邮件或生产服务。

## 包内容

| 路径 | 作用 |
| --- | --- |
| `TASK.md` | 交给解题者的任务说明、四条缺陷的验收口径、范围与验证方式 |
| `workspace/` | **带缺陷的初始工程**，可直接安装、迁移、构建、启动并复现问题 |
| `reference/` | **完整参考解**：Server Actions + 参数化 SQL 白名单 + 版本条件事务 + 精确失效 + 按工单隔离的表单 |
| `alt/` | **另一正确实现**：Route Handlers + exclusive 事务 + JS 白名单投影 + render-time 草稿重置 |
| `controls/` | 四个不完整/规避对照，各自应在对应家族断言失败 |
| `verifier/` | 独立黑盒 verifier（36 项行为断言，Playwright + HTTP + SQLite 直查） |
| `evidence/` | 完整验证矩阵的真实运行日志、`results.json`、截图与矩阵汇总 |
| `RUBRIC.md` | 逐项断言的前置、操作、期望、判据、反例与证据 |
| `PROVENANCE.md`、`THIRD_PARTY.md`、`LICENSE-ORIGINAL.md` | 来源、第三方许可与原创授权 |

## 环境与依赖

- Node.js 22 或更高版本；npm。
- 应用依赖：Next.js 15.5.31、React 19.1.10、better-sqlite3 13.2.0、TypeScript 5.9.3；版本由各目录的 `package-lock.json` 锁定。
- 验证依赖：`verifier/` 下的 Playwright 1.66.1 与本地 Chromium。
- 运行与验收代码不调用外部 API、不下载素材、不需要密钥或生产环境配置。首次 `npm ci` 与 `npx playwright install chromium` 需要网络。
- 仓库根有 `.gitattributes`（`* text=auto eol=lf`）；Windows 默认设置检出也使用 LF。verifier 的先决文件哈希校验会先把 `\r\n` 归一为 `\n`，CRLF 工作区不会被误判为篡改。

## 快速开始：初始 workspace

```bash
cd workspace
npm ci
npm run db:setup
npm run typecheck
npm run build
npm run start
```

`npm run start` 通过 `scripts/start.mjs` 显式把 Next.js 绑定到本机回环地址，端口由 Next.js 默认值或 `PORT` 环境变量决定；verifier 启动服务时同样显式绑定回环。启动后在浏览器打开终端输出的本地地址即可。数据库在 `npm run db:setup` 时由 `data/seed.json` 重新生成到 `data/foldpress.db`；删除该文件不会影响可复现性。

员工入口是 `/staff/login`，用角色选择按钮进入工作台：

| 员工 | 角色 | 演示用途 |
| --- | --- | --- |
| 林知夏 | 店主 | 全部字段与状态推进 |
| 周砚 | 印工 | 可改内部备注、加急与推进状态，不可改取件时段 |
| 顾清 | 前台 | 可改取件时段与加急，不可改内部备注或推进状态 |

合成查件码（仅演示，不是真实凭证）：

| 公开单号 | 查件码 | 状态 |
| --- | --- | --- |
| FP-1040 | `a1c9f4d2e7b84c3fa6d091b5` | 有效 |
| FP-1041 | `b7e2d9c4f1a64e8b9d0c3a72` | 有效 |
| FP-1042 | `c4f8a1d9e2b74c6fa0d3e581` | 有效 |
| FP-1043 | `d9a3e7b1c6f24e8a9b0d5c47` | 已撤销 |
| FP-1044 | `e2c6b8f4d1a94e7b8c0f3d69` | 有效 |

## 四条可复现缺陷

| 编号 | 现象 | 关键验收 |
| --- | --- | --- |
| F01 | 顾客查件页/查件 API 把完整工单与联系人带给客户端；已撤销查件码仍可打开 | 只返回显式公开白名单；仅未撤销、格式正确且存在的查件码可见；无效、猜测或已撤销统一 404；HTML、RSC Flight、API、客户端存储、可见文本与 404 页都无内部字段 |
| F02 | 两位员工同时打开工单，后保存者用旧页面覆盖先保存者的字段，且两次都成功 | `expectedVersion` 在事务内校验；过期版本返回可识别的 `VERSION_CONFLICT` 和当前值（HTTP 409）；不静默重放、不部分写入；刷新后再提交保留双方修改；审计版本与数据版本一致 |
| F03 | 看板推进状态或详情保存成功，但当前界面仍是旧值，要硬刷新；失败时也不应误刷新 | 成功后看板、详情、当前查件读模型直接显示新值；另一个浏览器上下文读到同一版本；冲突或失败不覆盖数据；纸墨库存不受既有工单编辑影响 |
| F04 | 给工单 A 写内部备注但未保存，切到 B 后输入框仍显示 A 的草稿，保存 B 会把 A 的备注写入 B | 鼠标或键盘切单后立即加载 B 的字段；未保存草稿既不落库也不入审计；提交目标与可见工单、可见版本同步；旧页面只能作用于原单，版本过期则冲突 |

四条缺陷都源于业务代码与真实交互路径，不是靠测试钩子制造的假失败。初始 workspace 只因这四类问题导致 verifier 失败；角色写入边界、报价、库存扣减、新建工单、状态流转、审计和移动布局属于回归项，初始也应通过。

## 参考解、异解与有限定范围的对照

- `reference/` 保留 Server Actions 写入。修复点：`getPublicTracking` 的 SQL 与对象双白名单；`saveJob`/`advanceStatus` 的事务内版本检查、带版本条件的更新与冲突返回；写入后对看板、工单列表、详情、有效 `track/` 路径做 `revalidatePath`；客户端成功后 `router.refresh()`；编辑器用 `key={selected.id}` 隔离草稿。
- `alt/` 把保存和状态推进改成 Route Handler 的 `fetch` 调用，使用 `exclusive` 事务；查件在 JS 层经显式白名单重新构造；编辑器不换 key，而是在渲染阶段按 `job.id` 重置草稿。它证明 verifier 接受与参考解机制不同的正确实现。
- `controls/` 四个对照：CSS 只隐藏泄漏内容、服务端不校验版本、只刷新看板而不刷新详情、只清显示但仍把提交发给旧工单。它们分别用于证明 verifier 不会把不完整实现或规避实现误判为通过。

## 运行 verifier

每个应用目录都需要先安装依赖（`npm ci`）。verifier 自己也要安装依赖和 Chromium：

```bash
cd verifier
npm ci
npx playwright install chromium
node run.mjs --app ../workspace --label initial-check --port 3419
```

`run.mjs` 会执行 `db:setup`、`typecheck`、`build`，启动生产服务，再以真实浏览器、HTTP 与 SQLite 直查执行 36 项断言。结果写入输出目录的 `results.json`、`screenshots/` 与各阶段日志。全部通过时退出码为 0；存在失败断言时为 1；脚本自身异常为 2。

对初始 workspace，预期退出码为 1，F01–F04 各有失败；对 reference 与 alt，预期退出码为 0、36/36 通过。完整矩阵：

```bash
cd verifier
node run-all.mjs
```

干净克隆中如各应用尚无 `node_modules`，可使用 `node run-all.mjs --install`；它会先在 workspace、verifier、reference、alt 与四个 controls 中执行 `npm ci`。矩阵运行会重写 `evidence/runs/` 与 `evidence/verifier-matrix.json`。

## 证据索引

- `evidence/run-all.log`：矩阵的完整控制台输出。
- `evidence/verifier-matrix.json`：逐轮退出码、通过数、失败断言、期望是否满足、重复运行稳定性。
- `evidence/runs/initial-run1/`、`initial-run2/`：同一初始工程两次独立运行。
- `evidence/runs/reference-run1/`、`reference-run2/`：参考解两次独立运行。
- `evidence/runs/alt-run1/`：异解运行。
- `evidence/runs/control-*/`：四个残缺/规避对照运行。
- 每轮目录包含 `results.json`、阶段日志和关键状态截图（重跑对照与第二次运行按脚本参数省略部分截图）。

日志中的临时回环地址与本机绝对路径已用可读标签替换；退出码、断言结果和测试数据未改写。

## 设计边界

- 认证是演练用的角色选择 Cookie，不是生产级认证；没有密码、真实账号、会话轮换或权限中心。
- 不包含真实账单、支付、邮件、物流或外部对象存储。
- F03 的陈旧读取层是 Next.js 的客户端 Router Cache 与缺少再验证/刷新，不是自建的定时读缓存；修复用精确路径再验证与 `router.refresh()`，没有增加 TTL 缓存。
- 新建工单的路径在初始与参考解中都存在，并作为回归项验证。它在成功后进入新工单详情，不作为第四条独立缺陷。
- 题包的核心断言是黑盒行为；`data-testid` 仅用于稳定定位，不参与业务通过与否的判断。
- 独立复核报告见 `verifier/INDEPENDENT-REVIEW.md`（复核代理与实现上下文分离，结论为 GAPS FOUND）；对发现的逐项修复、接受项与剩余风险见 `verifier/REVIEW-RESPONSE.md`。该复核仍不是第三方人类工程师签核；外部验收口径风险已在回应中披露。

## 授权

原创代码、题目、文档、测试与合成数据的授权范围见 `LICENSE-ORIGINAL.md`；第三方依赖的版本、许可证与出处见 `THIRD_PARTY.md`。第三方部分不扩授。
