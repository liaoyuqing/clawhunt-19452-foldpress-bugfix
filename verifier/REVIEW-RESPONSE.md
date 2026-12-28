# REVIEW-RESPONSE · 对独立复核发现的处理

- 复核报告：`verifier/INDEPENDENT-REVIEW.md`，复核代理 `delivery-19452/reviewer-19452`，结论 **GAPS FOUND**（2026-12-29）。
- 处理日期：2026-12-29。报告保留原结论；本文件记录交付方逐项处理、复验与仍接受的风险。
- 重要：独立复核是职责分离的代理复核，不是第三方人类工程师签核（R-07 仍适用）。

## 逐项处理

| 发现 | 处理 | 状态 |
| --- | --- | --- |
| R-01 F01 非公开字段覆盖不足 | 扩展 `SECRET1/SECRET4`：全部客户名、非公开字段的带引号属性名（避免 `ink` 命中 `link` 这类误报）、错误响应体、全部元素属性值与 `documentElement.outerHTML`；F01-01/03/04/05/06/07/08 都增加检查 | 已修 |
| R-02 断言过拟合 UI 形式 | 移除 `data-debug` 必须为 null 的要求；冲突面板不再要求 `vN` 与字面 `false`，接受版本数字与 false/否/未加急/不加急/no；F03 快照标签接受同义文案 | 已修 |
| R-03 expectedVersion 缺省/非法值缺测 | F02-05 增加 missing/null PATCH；F02-06 增加 missing/null advance；均检查状态、行、审计计数不变；F02-06/F04-05 增加审计计数断言 | 已修 |
| R-04 角色回归只覆盖单向 | REG-01 增加匿名 PATCH/advance 401；REG-02 增加前台合法改时段/加急、印工合法改备注/推进；被拒路径同时检查行、版本、审计不变 | 已修 |
| R-05 oracle 信任边界 | verifier 使用自己的 `better-sqlite3@13.2.0`；`trusted-hashes.json` 对 `package.json`、`package-lock.json`、`data/seed.json`、`db/schema.sql`、`scripts/db-setup.mjs`、`scripts/start.mjs` 做 SHA-256 校验，任一变化在 db:setup 前退出 2 | 已缓解（非完整沙箱） |
| R-06 回环绑定声明无配置 | 7 个应用各加 `scripts/start.mjs`，`npm run start/dev` 与 verifier 启动 Next 时都显式 `-H` 回环 IPv4 地址；README 更新 | 已修 |
| R-07 工程师/独立复核口径 | 无法提供第三方人类工程师签核；PROVENANCE/README/RUBRIC 继续如实写明 AI 原创与代理复核，并在交付正文与 REVIEW 披露 | 接受的风险 |
| R-08 文档/证据声明不一致 | `run-all.mjs` 现在自己写 UTF-8 的 `evidence/run-all.log` 并脱敏包路径；修正“五写四冲突”为“四写三冲突”；说明第二轮缺 build/typecheck 日志；删除 `verification-output/`；独立复核报告现已存在 | 已修 |
| R-09 局部覆盖与恒真断言 | F04-03 用切单前基线比较 job1 取件时段并检查审计计数；F03-03 检查版本/取件/加急/备注/状态；F03-06 同时检查 HTML；F01 错误响应体加检查 | 已修 |
| R-10 运行器诊断与端口假设 | `run.mjs` 启动前预检端口占用；`run-all.mjs` 捕获子进程输出并写入聚合日志；仍保留固定端口与顺序场景耦合 | 部分修（剩余见下） |

## 复验

最终复验见 `evidence/verifier-matrix.json` 与 `evidence/runs/`：

- initial 两次：17/36，F01/F02/F03/F04 均有失败，REG 全过，逐项稳定；
- reference 两次：36/36；alt：36/36；
- controls：css-only 30/36（F01，含隐藏 DOM 泄漏）、no-version 28/36（F02 故障为主，并联动 F04 旧页）、board-only 35/36（仅 F03-03）、clear-display 32/36（F04-01/03/04/05）；独立复核报告中的 31/36 与 33/36 是修复前矩阵的当时快照。
- `allExpectationsMet=true`。

## 仍接受/未解决的风险

1. R-07：没有第三方人类工程师构建或签核记录；若采购口径按字面要求人类资深工程师，需要另行补充，不能由本包替代。
2. R-10：断言场景共享一个 SQLite 库与服务进程；候选若破坏登录/JSON/建库脚本，部分准备步骤在 `record()` 之外仍可能使运行器以 2 退出而不是给出逐项 FAIL。端口虽有预检，默认矩阵端口仍固定。
3. R-05：哈希校验与独立 SQLite 驱动降低了 seed/schema/脚本被篡改的风险，但 verifier 仍执行候选的 `npm run build` 并使用候选的 `node_modules`（干净环境应先 `npm ci`）；不是完整安全沙箱。
4. 认证仍是角色选择 Cookie，不是生产认证；没有真实支付/邮件/外部服务。
5. 干净安装证据只覆盖 `workspace/`；reference/alt/controls 使用同一锁文件并复用已安装依赖，未分别重新 `npm ci`。
6. 证据日志中的本机路径已脱敏；若未来手工重跑，需重新检查 `run-all.log` 与逐轮日志不引入本机绝对路径。
## 主会话第 1 轮复核回修：CRLF 工作区误报

- 打回问题：默认 Windows clone 在无 `.gitattributes` 时会以 CRLF 检出 `package.json` 等文件；`trusted-hashes.json` 记录的是 LF 内容的哈希，原 `verifyTrustedFiles` 对 raw bytes 求 SHA-256，导致 9 个变体均在 db:setup 前以 `trusted scaffold file changed: package.json` 退出 2。
- 修复 1：仓库根新增 `.gitattributes`，`* text=auto eol=lf`，并显式将图片、字体、数据库等声明为 binary；Windows 默认 clone 也得到 LF。
- 修复 2：`verifier/run.mjs` 的 `verifyTrustedFiles` 先把文件内容中的 `\r\n` 归一为 `\n` 再求 SHA-256；`trusted-hashes.json` 仍记录 LF 归一哈希。对 CRLF 版本的 `package.json` 单独核对：raw 哈希 `9cfbc8d87129358e56143cc3d9e5ae0df3dd73a55fa774cecb91f5fd8357843d`，归一后为 `2541ae614be276198465fb4c26e40a5a251801f57020077b4ba5a0d94b4f1883`，与 trusted 一致。
- 重新验证：在 `core.autocrlf=true` 的全新默认 Windows clone 中，通过 `node verifier/run-all.mjs --install` 安装并执行 9 轮矩阵；`verifier-matrix.json` 为 `allExpectationsMet=true`，initial 17/36 两次一致，reference 两次 36/36，alt 36/36，四个 controls 分别 30/36、28/36、35/36、32/36。这组证据已更新进 `evidence/`。
- 显式 CRLF 复验：把 reference 的 6 个 trusted scaffold 文件改为 CRLF 后，`node run.mjs --app ../reference --label crlf-reference --no-build` 仍显示 `trusted scaffold verified: 6 files` 并通过 36/36，见 `evidence/crlf-reference-check/`。
