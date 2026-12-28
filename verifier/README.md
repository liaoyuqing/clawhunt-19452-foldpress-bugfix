# FOLDPRESS verifier 说明

本目录是一个**黑盒**验收器，不与应用的内部状态耦合。它只通过以下入口观察系统：

- 真实 HTTP 请求：页面、公开查件、员工 API、报价 API、库存 API、新建工单；
- Playwright Chromium：按用户可见的标签、角色与点击路径操作，读取 DOM 与浏览器存储；
- SQLite 直查：动作完成后读取 `jobs`、`job_notes`、`audit_log`、`inventory` 与 `tracking_tokens` 的落库结果。

## 目录

| 文件 | 说明 |
| --- | --- |
| `run.mjs` | 单应用运行器：重新初始化数据库、类型检查、构建、启动生产服务、运行断言并收集输出 |
| `checks.mjs` | 36 项行为断言（F01 八项、F02 七项、F03 六项、F04 六项、回归九项） |
| `run-all.mjs` | 完整矩阵：initial 两次、reference 两次、alt 一次、四个 controls 各一次 |
| `INDEPENDENT-REVIEW.md` | 独立复核代理报告（结论 GAPS FOUND；非人类签核） |
| `REVIEW-RESPONSE.md` | 对复核发现的逐项处理、剩余风险与复验结果 |
| `verification-output/` | 临时输出目录，不随包分发 |

## 单应用运行

先确保目标应用与 verifier 都已安装依赖，并安装 Chromium：

```bash
npm ci
npx playwright install chromium
node run.mjs --app ../reference --label reference-check --port 3419
```

可用参数：`--app`、`--label`、`--out`、`--port`、`--no-build`、`--no-screenshots`。`--no-build` 只在已验证的同一应用构建上复用 `.next/BUILD_ID`，用于重复稳定性运行。

输出：

- `results.json`：`label`、`startedAt`、`finishedAt`、`durationMs`、`total`、`passed`、`failed` 与每项 `checks[]`（`id`、`title`、`status`、`detail`、`durationMs`）；
- `orchestrator.log`、`db-setup.log`、`typecheck.log`、`build.log`；
- `screenshots/*.jpg`：关键状态截图；第二次运行与部分对照可按参数关闭。

退出码：0 = 所有断言通过；1 = 至少一项行为断言失败；2 = 运行器或环境异常。初始 workspace 预期为 1，reference/alt 预期为 0。

## 断言家族

| 家族 | 断言数 | 覆盖 |
| --- | --- | --- |
| F01 | 8 | 公开查件页 HTML/RSC、公开 API 白名单、撤销/畸形/不存在令牌、员工 Cookie 不扩大权限、可见文本与浏览器存储 |
| F02 | 7 | 双浏览器旧版本覆盖、冲突提示与当前值、刷新后保留双方修改、旧版本 API PATCH/advance 409、同版本并发四写三冲突、审计版本对应 |
| F03 | 6 | 看板推进就地更新、硬刷新对照、详情保存快照更新、另一上下文读取、库存不动、公开读模型新鲜度 |
| F04 | 6 | 鼠标/键盘切单草稿隔离、未保存不入库/审计、保存目标与可见单版本同步、旧页面冲突不覆盖 |
| REG | 9 | 登录门禁、角色写入边界、员工读取公开与内部信息、报价、既有工单不改库存、新建工单/库存/查件码、状态流、390px 移动布局 |

详细前置、操作、期望、判据、反例与证据见根目录 `RUBRIC.md`。

## 完整矩阵

```bash
node run-all.mjs
```

在干净克隆中，各应用目录需要先执行 `npm ci`；也可以用 `node run-all.mjs --install` 统一安装。矩阵会重置 `../evidence/runs/` 与 `../evidence/verifier-matrix.json`，并检查：

- initial 两次均在 F01–F04 各有失败；
- reference、alt 两次/一次均 36/36 通过；
- 四个 controls 各自在目标断言家族失败；
- initial 两次与 reference 两次的逐项映射一致。

## 独立性与局限

- 断言先于参考修复的最后定型编写，且不复用应用的业务函数或常量；除种子数据的预期值外，预期均来自规格。
- `trusted-hashes.json` 记录 LF 归一后的哈希；`run.mjs` 在比较前把 `\r\n` 替换为 `\n`，因此默认 Windows 检出（CRLF）不会误报；仓库根的 `.gitattributes` 仍会强制 LF 检出的正常路径。
- `data-testid` 是公开的 UI 契约，verifier 用它稳定定位，但不会检查实现细节或调用 Server Action / 内部模块。
- 认证使用演练角色 Cookie，无密码体系；安全性断言按本任务的合成场景限定，不构成生产安全认证。
- 本 verifier 不设置毫秒级性能门槛；缓存与刷新通过“不硬刷新是否可见新值”、第二上下文一致性、版本/审计计数与并发冲突来判定。
- `F03-06` 兼容初始的嵌套读模型与参考解的公开顶层读模型，仅用于新鲜度回归，不替代 `F01-02` 的严格白名单。
- 独立复核报告见 `INDEPENDENT-REVIEW.md`；处理记录见 `REVIEW-RESPONSE.md`。复核为职责分离的代理复核，不声称有第三方人类工程师签核。
