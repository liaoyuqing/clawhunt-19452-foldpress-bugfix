# EVIDENCE · 实跑记录与判读

本目录只放真实执行 verifier 产生的输出，不是手写结论。最终矩阵命令：

```bash
cd verifier
node run-all.mjs
```

命令会依次构建并验证 `workspace/`（两次）、`reference/`（两次）、`alt/`（一次）与 `controls/` 四个对照，每次先重新初始化 SQLite 种子，再以生产构建启动应用。

本目录的最终矩阵在 `core.autocrlf=true` 的全新默认 Windows clone 中运行 `node run-all.mjs --install` 生成（clone 目录名为 `clean-crlf`，因此 `verifier-matrix.json` 的 `packageRoot` 是 `clean-crlf`）；这轮修复了 CRLF 工作区导致 trusted hash 误报的问题，证据见下文“CRLF 专项复验”。

## 最终矩阵

| 运行 | 应用 | 通过/总数 | 失败断言 | 预期 |
| --- | --- | --- | --- | --- |
| initial-run1 | workspace | 17/36 | F01-01/02/03/04/07/08、F02-02..07、F03-01/03、F04-01/03/04/05/06 | 不通过，四家族都有失败 |
| initial-run2 | workspace | 17/36 | 同上（逐项一致） | 不通过，可稳定复现 |
| reference-run1 | reference | 36/36 | 无 | 通过 |
| reference-run2 | reference | 36/36 | 无 | 重复运行稳定 |
| alt-run1 | alt | 36/36 | 无 | 不同正确实现通过 |
| control-css-redaction-only | controls/css-redaction-only | 30/36 | F01-01/02/03/04/07/08 | F01 家族失败（含隐藏 DOM 泄漏） |
| control-no-version-check | controls/no-version-check | 28/36 | F02-02..07、F04-05/06 | F02 家族失败（并联动旧页 F04） |
| control-board-only-refresh | controls/board-only-refresh | 35/36 | F03-03 | 详情刷新不完整 |
| control-clear-display-old-target | controls/clear-display-old-target | 32/36 | F04-01/03/04/05 | 只清显示失败（含旧页版本/审计联动） |

逐轮机器可读结果在 `runs/<label>/results.json`；通过数、退出码、期望满足情况与稳定性见 `verifier-matrix.json`。`run-all.log` 由 `run-all.mjs` 自己以 UTF-8 写入，是矩阵控制台输出；其中仅本机路径/回环地址作脱敏。

## 初始基线的 F01–F04 覆盖

- F01：`F01-01/02/03/04/07/08` 失败，证明公开 HTML/RSC、公开 API、撤销码、员工 Cookie、浏览器可见文本/存储都能抓到泄漏；`F01-05/06` 通过，证明 404 统一性不是偶然。
- F02：`F02-02/03/04/05/06/07` 失败，涵盖双浏览器覆盖、冲突缺失、刷新恢复失败、API 409 缺失与四并发全成功。
- F03：`F03-01/03` 失败，看板与详情都不就地更新；`F03-02/04/05/06` 通过，证明写入其实已提交、库存未动、公开读模型不陈旧。
- F04：`F04-01/03/04/05/06` 失败，涵盖鼠标/键盘串稿、旧目标/旧版本写入与冲突缺失；`F04-02` 通过，说明仅切单不写库。
- 回归 `REG-01..09` 在初始、参考、异解与清除显示对照中均通过；no-version 对照仅因旧页版本场景联动 F04-05/06 失败。

## 干净安装

`clean-install.log` 记录从 `workspace/` 复制到无 `node_modules`、无 `.next`、无数据库的目录后执行：`npm ci` → `npm run db:setup` → `npm run typecheck` → `npm run build`，四步均 `EXIT=0`。该日志中的本机绝对路径已替换为 `<clean-check>` 等标签。

## 截图与日志

- 每轮 `screenshots/` 是 Playwright 真实页面截图（JPEG，降质仅用于减小体积）；`--no-screenshots` 用于第二次稳定性运行。
- `build.log`、`typecheck.log`、`db-setup.log`、`orchestrator.log` 是每轮原始阶段输出；使用 `--no-build` 的 initial-run2 与 reference-run2 复用同一应用的已验证构建，因此没有新的 `build.log`/`typecheck.log`。`results.json` 的 `detail` 记录每项断言的实际观察值。
- 应用日志中的回环地址已替换为 `local-test-server` 标签；本机工作路径替换为 `<app>`/`<package>`。

## CRLF 专项复验

- 仓库根的 `.gitattributes` 强制 LF；`verifier/run.mjs` 在 trusted hash 比较前把 `\r\n` 归一为 `\n`。
- 额外将 `reference/` 下 6 个 trusted scaffold 文件（`package.json`、`package-lock.json`、`data/seed.json`、`db/schema.sql`、`scripts/db-setup.mjs`、`scripts/start.mjs`）改为 CRLF，再用 `--no-build` 跑 reference：`crlf-reference-check/orchestrator.log` 显示 `trusted scaffold verified: 6 files`，`results.json` 为 36/36，退出码 0。

## 未运行的检查

- 本包没有真实支付、邮件、生产认证或外部服务，因此不对这些能力作测试声明。
- 不设置毫秒级性能阈值；性能相关关注点通过并发冲突、版本/审计计数、无需硬刷新和刷新范围断言覆盖。
