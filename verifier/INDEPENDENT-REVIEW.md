# INDEPENDENT-REVIEW · FOLDPRESS 题目包与 verifier 复核

- 复核日期：2026-12-29（Asia/Shanghai）
- 订单：ClawHunt 19452，`foldpress-bugfix`
- 复核角色：`delivery-19452/reviewer-19452`，与实现上下文分离的复核代理；未参与题目包实现。
- 路径口径：除特别注明外，下文文件路径均相对 `foldpress-bugfix/` 根目录。

## 复核范围、方法与证据时点

- 读取对象：`REQUIREMENT.md`、`problem.json`、`README.md`、`TASK.md`、`RUBRIC.md`、`PROVENANCE.md`、`LICENSE-ORIGINAL.md`、`THIRD_PARTY.md`、`verifier/README.md`、`verifier/checks.mjs`、`verifier/run.mjs`、`verifier/run-all.mjs`、`evidence/README.md`、`evidence/verifier-matrix.json`、`evidence/run-all.log`、`evidence/clean-install.log`、9 个 `evidence/runs/*/results.json`，以及 workspace、reference、alt、四个 controls 的相关源码差异、种子数据、SQLite schema、启动与认证配置。
- 方法：静态审阅与源码差异比对；对照断言 ID、oracle 来源、矩阵结果和文档声明。
- 未启动新测试，未监听或占用端口，未修改任何应用、verifier、脚本输出或 evidence 文件；唯一写入的是本报告。运行层观察均来自读取交付方落盘的矩阵与日志，不是本复核复跑所得。
- 复核开始时矩阵处于重跑状态：`verifier/checks.mjs` 与 `verifier/run.mjs` 的时间戳为 01:00 左右，`controls/board-only-refresh/app/actions.ts` 为 01:04 左右，矩阵于 01:08:44 重新启动，最终于本地时间 01:24:11 落盘（`generatedAt=2026-12-28T17:24:11.485Z`）。本报告只采用这一轮最终产物；早期中间结果未作为结论依据。
- 环境记录：Windows 11，Node v22.22.2，npm 11.12.1；最终矩阵记录的 Node 同为 v22.22.2。

## 结论

**GAPS FOUND**。

最终矩阵的 `allExpectationsMet` 为 `true`：reference 两次与 alt 均为 36/36，四个 controls 均在目标断言上失败，initial 两次稳定为 17/36（19 项失败），initial 与 reference 的逐项稳定性均为 `true`。说明题目包可运行，参考解、异解与对照在本次最终矩阵上具备区分度。

同时，本复核识别出若干需要修复或明确接受的缺口：F01 对非公开字段的覆盖不完整；两处断言与初始/参考 UI 的具体文案或属性形式强绑定；版本契约缺少缺省/非法 `expectedVersion` 的负向用例；角色回归只覆盖了单向禁止；verifier 的 SQLite 驱动、种子与构建脚本来自被测应用，形成可被规避的信任边界；另有多处文档/证据声明与最终产物不一致，以及“工程师独立复核/资深工程师构建”的外部验收口径风险。详见“发现”。

## 1. 36 项断言逐项覆盖表

`verifier/checks.mjs` 中 `await record(...)` 调用共 36 个：F01 8 个、F02 7 个、F03 6 个、F04 6 个、REG 9 个，与 `RUBRIC.md`、`TASK.md` 的编号口径一致。

| 断言 ID | 断言目标 | Oracle 来源 | 复核判定 |
| --- | --- | --- | --- |
| F01-01 | 公开查件页 200，含公开标题与公开进度，无内部备注/联系人/调试载荷 | HTTP 原始 HTML/RSC 文本 | 部分：只对 `SECRET1` 黑名单取样，未覆盖客户名、价格等非公开字段（R-01） |
| F01-02 | 查件 API 顶层键恰为 6 个公开键；notes 仅 body/createdAt；无内部备注 | HTTP JSON 键集、值与种子对照 | 基本充分；API 侧白名单判据具体 |
| F01-03 | 已撤销查件码页面 404，错误体无内部数据 | HTTP 状态 + HTML/SECRET4 | 基本充分；错误体仍只是黑名单检查 |
| F01-04 | 已撤销查件码 API 404 | HTTP 状态 | 部分：未检查响应体是否泄漏（R-09） |
| F01-05 | 畸形查件码 page/API 均 404 | HTTP 状态 | 基本充分；仅一个畸形样例 |
| F01-06 | 不存在但格式正确的 24 位码 page/API 均 404 | HTTP 状态 | 充分 |
| F01-07 | 带员工 Cookie 的公开页面与 API 仍只返回公开投影 | HTTP 原始 HTML/JSON | 部分：页面侧仍仅黑名单，API 键集检查充分（R-01） |
| F01-08 | 可见文本、localStorage/sessionStorage、DOM 属性无内部数据 | Playwright innerText、storage 与属性 | 部分且形式绑定：可见文本只查 4 个串，DOM 只查 `data-debug` 且要求其为 null（R-01、R-02） |
| F02-01 | A 保存取件时段成功，DB 值/版本与最新审计版本一致 | 页操作 + SQLite | 基本充分；作为后续冲突场景的前置 |
| F02-02 | B 用旧版本提交不得覆盖 A，审计不增 | 页操作 + SQLite | 充分 |
| F02-03 | 冲突面板显示 VERSION_CONFLICT、当前取件时段、版本、加急值 | Playwright 文本 | 形式绑定：要求文本包含 `vN` 与字面 `false`（R-02） |
| F02-04 | 刷新后重提保留双方修改，版本与审计一一对应 | 页操作 + SQLite | 充分 |
| F02-05 | 旧版本 API PATCH 返回 409/VERSION_CONFLICT/current，行与审计不变 | HTTP JSON + SQLite | 充分 |
| F02-06 | 已取件工单的旧版本 advance 返回 409/VERSION_CONFLICT，状态/版本不变 | HTTP JSON + SQLite | 基本充分；未核对审计条数不变（R-03） |
| F02-07 | 4 个同版本并发 PATCH 仅 1 个成功、3 个冲突，版本/审计只增一次 | HTTP + SQLite | 基本充分；verifier README 写成“五写四冲突”（R-08） |
| F03-01 | 看板推进后无需硬刷新显示新状态，DB 已提交 | Playwright + SQLite | 充分 |
| F03-02 | 硬刷新看板显示已提交的新状态 | Playwright + SQLite | 充分；作为动作已提交的对照 |
| F03-03 | 详情保存后 saved-version 与 saved-pickup 就地更新 | Playwright + SQLite | 部分：只查两个快照字段，未查加急、备注、状态等其他字段（R-09） |
| F03-04 | 另一浏览器上下文读到同一新版本与取件时段 | 新 Playwright 上下文 + SQLite | 充分 |
| F03-05 | 看板推进与详情保存不改动纸墨库存 | SQLite 六行库存 | 充分 |
| F03-06 | 写入后公开查件 API 返回新取件时段 | HTTP JSON | 部分：只查 API 与取件时段，未查公开 HTML、状态或其他字段（R-09） |
| F04-01 | 鼠标切单后 note/pickup/rush 切换为 job2 的值，焦点不在旧 textarea | Playwright DOM 值与 activeElement | 充分 |
| F04-02 | 仅切单不写任何工单或审计，草稿不入审计 | SQLite 行与审计计数/明细 | 充分 |
| F04-03 | 切单后直接保存只写 job2，job2 保留自身备注/时段，job1 不被写入 | 页操作 + SQLite | 基本充分；job1 取件时段比较为恒真断言（R-09） |
| F04-04 | 键盘 Enter 切单后带回 job2 自有备注，焦点不在 textarea | Playwright + activeElement | 充分 |
| F04-05 | 旧页面提交不覆盖另一个页面已保存的新字段/版本，草稿不入审计 | 两上下文页操作 + SQLite | 基本充分；未核对审计条数（R-03） |
| F04-06 | 旧页面显示冲突面板与当前取件时段 | Playwright 文本 | 充分 |
| REG-01 | 匿名访问员工页重定向登录，员工 API 返回 401 | HTTP 状态与 Location | 基本充分；未覆盖所有员工读写端点（R-04） |
| REG-02 | 前台不能写内部备注/推进，印工不能写取件时段；印工可改内部备注 | HTTP + SQLite | 部分：未覆盖前台/印工的允许路径，禁止推进后未查库（R-04） |
| REG-03 | 前台可读取工单公开进度与内部协作信息 | HTTP JSON | 充分 |
| REG-04 | 报价 API 普通/加急/非法数量行为正确 | HTTP JSON | 充分 |
| REG-05 | 编辑工单后库存六行与种子一致 | SQLite | 充分 |
| REG-06 | 新建工单返回 201、FP-1045、6260 分、库存扣减、有效 token、审计 | HTTP + SQLite | 基本充分；创建请求在 `record` 之外，异常会中止运行器（R-10） |
| REG-07 | 新工单的查件页与 API 可访问 | HTTP HTML/JSON | 充分 |
| REG-08 | job4 两次推进 received→proofing→printing，版本与审计对应 | HTTP + SQLite | 充分 |
| REG-09 | 390x844 视口下查件页无横向溢出，状态可见 | Playwright 几何量与文本 | 充分 |

## 2. 最终矩阵与区分度

最终 `evidence/verifier-matrix.json` 摘要：

| 运行 | 应用 | 结果 | 失败断言 | 期望满足 |
| --- | --- | --- | --- | --- |
| initial-run1 | workspace | 17/36 | F01-01/02/03/04/07/08、F02-02..07、F03-01/03、F04-01/03/04/05/06 | 是 |
| initial-run2 | workspace | 17/36 | 同上（逐项一致） | 是 |
| reference-run1 | reference | 36/36 | 无 | 是 |
| reference-run2 | reference | 36/36 | 无 | 是 |
| alt-run1 | alt | 36/36 | 无 | 是 |
| control-css-redaction-only | controls/css-redaction-only | 31/36 | F01-01/02/03/04/07 | 是（目标 F01） |
| control-no-version-check | controls/no-version-check | 28/36 | F02-02..07、F04-05/06 | 是（目标 F02） |
| control-board-only-refresh | controls/board-only-refresh | 35/36 | F03-03 | 是（目标 F03-03） |
| control-clear-display-old-target | controls/clear-display-old-target | 33/36 | F04-01/03/04 | 是（目标 F04） |

### 初始基线的失败集合

- F01：F01-01/02/03/04/07/08 失败，覆盖完整工单泄漏、公开 API 形状、撤销码、员工 Cookie 与浏览器可见文本；F01-05/06 在初始即通过，符合“畸形/不存在令牌本来就返回 404”的设计。
- F02：F02-02/03/04/05/06/07 失败；F02-01 通过，原因是它只检查首次成功保存，不检查并发条件，符合其“流程前置”定位。F02-04 的失败由 F02-02 的覆盖写入串联而来，不是独立缺陷。
- F03：F03-01/03 失败，F03-02/04/05/06 通过。看板/详情的就地刷新缺陷被命中，硬刷新、另一上下文、库存与 API 新鲜度作为对照项落位。
- F04：F04-01/03/04/05/06 失败，F04-02 通过（仅切单不写库）。F04-05/06 同时受 F02 版本契约影响，属于预期联动。
- REG-01..09 在 initial 全部通过，符合“既有功能回归初始应通过”的声明。整体 19 项失败与四类缺陷及其串联关系相符。

### 参考解、异解与四个 controls

- `reference/` 与 `alt/` 的差异是机制层面的：Server Actions 对 Route Handlers、`immediate` 对 `exclusive` 事务、SQL/DTO 白名单对 JS 层重建白名单、`key={selected.id}` 对渲染阶段按 `job.id` 重置；两者最终均为 36/36。
- 四个 controls 在最终矩阵中都只在目标断言上失败：css-only 命中 F01 的 5 项，no-version 命中 F02 的 6 项并联动 F04-05/06，board-only 仅命中 F03-03，clear-display 命中 F04-01/03/04。`allExpectationsMet=true`，initial/reference 的逐项映射稳定。
- 因此，“初始不通过、参考/异解通过、单个不完整对照被目标断言拒绝”的矩阵结果在最终产物上成立。限制见 R-01、R-02、R-04：矩阵结果不能单独证明所有不完整实现都会失败或所有不同正确实现都会通过。

## 3. 发现

严重度口径：高＝会导致错误放行/错误拒绝或结论不成立；中＝明确的覆盖、兼容、信任边界或交付口径缺口，需要修复或显式接受；低＝文档/稳健性/局部断言问题。

### R-01（中）F01 对非公开字段的白名单/黑名单覆盖不足

位置：`verifier/checks.mjs:12-29`、`verifier/checks.mjs:193`、`verifier/checks.mjs:207`、`verifier/checks.mjs:215`、`verifier/checks.mjs:246`、`verifier/checks.mjs:250`、`verifier/checks.mjs:257-269`；要求见 `TASK.md:36-39`。

`SECRET1` 只检查“预算上限 210 美元”“请复核第 3 帖折手”、邮箱、电话、`internalNote`/`contactEmail`/`contactPhone`/`data-debug` 等指定串；`SECRET4` 只检查第 4 单的摊位、邮箱、电话和 3 个字段名。客户名实际值（如“山雀读书会”“周末小市集”）、`priceCents`、`quantity`、`rush`、`version`、`paper`、`ink`、`createdAt` 等并未进入黑名单，F01-08 的可见文本更只检查 4 个字符串。

影响：F01-02 对 API 顶层键的检查很严格，但页面/RSC 侧只依赖黑名单。若某个实现修好了 API 白名单，页面侧仍返回客户名、价格、数量或其他未点名字段，F01-01/07/08 可能无法发现；TASK 明确要求 HTML、RSC、DOM 属性中不得出现客户名或其他内部字段。F01-08 也只检查 `data-debug` 这一项 DOM 属性，其他属性上的内部字段不会被发现。

建议：把页面/RSC 的判据扩展为对全部客户名、全部非公开字段值及字段名的检查，或解析 RSC/HTML 后按显式公开结构断言；DOM 属性检查应遍历相关元素属性值而不是只看 `data-debug`。

### R-02（中）两处断言与初始/参考 UI 的形式强绑定

位置：`verifier/checks.mjs:268-269`（F01-08，要求 `data-debug` 属性为 null）、`verifier/checks.mjs:309-319`（F02-03，要求冲突面板文本含 `vN` 与字面 `false`）；初始界面中的对应文案在 `workspace/app/staff/(console)/jobs/JobEditor.tsx:107-113`。

影响：TASK 只要求公开侧不带内部数据、冲突时“返回可识别的 VERSION_CONFLICT 以及当前已保存字段”，没有要求必须删除 `data-debug` 属性（保留仅含公开字段的该属性也满足语义），也没有规定版本必须显示为 `vN`、布尔值必须显示为英文 `false`。一个语义正确的实现若把冲突面板本地化为“否”或“版本 4”，或在 `data-debug` 中只保留公开字段，会被 F01-08/F02-03 判失败；这削弱了 AC4“不同正确实现均通过”。`alt/` 复用了参考解的冲突面板文案和 testid，因此它通过 36/36 不能证明这些形式约束对不同 UI 实现成立。

建议：把冲突面板断言改为读取当前值语义（例如通过稳定的 `conflict-current-*` 节点或解析值与版本数字），不绑定中文/英文字面；`data-debug` 若保留，应检查其值不含内部数据，而不是强制属性不存在。

### R-03（中）版本契约缺少缺省/非法 `expectedVersion` 的负向覆盖

位置：`verifier/checks.mjs:341-370`（F02-05/F02-06）、`:372-390`（F02-07）、`:539-560`（F04-05）；要求见 `TASK.md:46`。

现有负向用例都发送“数值型但过期”的 `expectedVersion`（`before.version - 1` 或旧页面携带的版本），没有测试 PATCH/advance 缺少 `expectedVersion`、传字符串/`null`/`NaN` 等情形。若实现把缺失值默认成当前版本，或只校验“旧值不等于当前值”而没有强制字段存在，现有断言不会命中；这违反“每次写入必须携带 expectedVersion”。另外 F02-06 与 F04-05 只检查版本/行数据，不检查失败是否仍新增审计条数。

建议：为 PATCH 与 advance 各增加缺少/非法 `expectedVersion` 的请求，断言 400/409、不落库且不新增审计；为失败提交统一断言审计计数不变。

### R-04（中）REG-02 角色回归只覆盖单向禁止与一条允许路径

位置：`verifier/checks.mjs:585-613`；要求见 `TASK.md:72-73`。

REG-02 检查了前台不能写内部备注、不能推进，印工不能写取件时段，以及印工可以写内部备注；但没有正向检查前台可以写取件时段/加急、印工可以写加急/推进状态，也没有在“前台推进被拒绝”后查询工单和审计是否保持不变。若实现误伤前台的合法编辑、或禁止所有推进，现有矩阵仍可让 REG-02 通过。REG-01 也只覆盖了看板、GET 列表/库存和 POST 新建，未覆盖员工 PATCH/advance 的匿名 401。

建议：按角色矩阵补足允许与禁止的写路径，并在每次被拒后同时断言数据库行、版本和审计不变。

### R-05（中）断言 oracle 的信任边界仍由被测应用提供关键组件

位置：`verifier/checks.mjs:103-106` 通过 `createRequire(path.join(appDir, "package.json"))` 加载被测应用的 `better-sqlite3`；`verifier/run.mjs:110-113` 执行被测应用的 `npm run db:setup`、`typecheck`、`build`；`verifier/run.mjs:62-75` 将被测应用脚本输出写入日志。

影响：断言不直接导入应用业务函数，但直接查询数据库所用的 SQLite 驱动、建库种子、schema、setup/typecheck/build 脚本都来自被测应用。`TASK.md:72` 禁止修改 verifier/种子/测试定位，但 verifier 自身没有对 seed/schema/脚本/依赖做完整性校验；在恶意提交可以改动这些文件且评测方未在干净依赖上重装的情况下，oracle 的独立性不完整。本复核未发现实际篡改，只指出设计上的可规避面。

建议：verifier 使用自己声明的只读 SQLite 驱动（或 Node 内置 sqlite），从受信任的种子副本生成校验数据库，并对 seed/schema/关键脚本做哈希校验；构建与数据库初始化命令最好由 verifier 自己执行可审计的等价步骤，而不是无条件信任应用 `package.json`。

### R-06（中）只监听本机回环地址的文档声明缺少实现依据

位置：`README.md:39`、`TASK.md:18-25`、`workspace/package.json:12`、`verifier/run.mjs:127`、`workspace/next.config.ts:4-10`。

`package.json` 的启动脚本是 `next start`，`run.mjs` 启动的是 `next start -p <port>`，均未传 `-H 回环 IPv4 地址`；本机安装的 `next@15.5.31` 的 `next start` 帮助文本标明 `--hostname` 的默认值为 `通配 IPv4 地址`（读取自 `workspace/node_modules/next/dist/bin/next:114`）。因此“服务只监听本机回环地址”的声明没有配置支撑，实际绑定需在运行时确认。本复核未启动服务，未观察实际 socket。若实际绑定 `通配 IPv4 地址`，仅靠角色选择 Cookie 的员工演练认证会暴露在局域网接口上。

建议：修正文档，或在启动命令中统一加 `-H 回环 IPv4 地址`，并在运行说明中写明默认 hostname 行为。

### R-07（中，合规/验收口径）AC3 的“工程师独立复核”与 AC5 的“来源”存在外部口径风险

位置：`REQUIREMENT.md:28-30`、`REQUIREMENT.md:39`、`PROVENANCE.md:5-15`、`PROVENANCE.md:22`、`README.md:117`、`RUBRIC.md:71`。

订单描述给出“真实项目脱敏或资深工程师构建”，并要求 verifier 由工程师独立设计复核。`PROVENANCE.md` 如实写明题目包为 AsterCode 交付代理原创、AI 编程代理参与实现与验证，未复制真实项目；本复核和文档也明确这是职责分离的代理复核，不是第三方人类工程师签核。文档的诚实性没有问题，但如果甲方按字面要求人类资深工程师构建或第三方工程师签核，当前证据链不足以满足该口径；“首创/未复制”也只有自述，没有独立代码来源扫描或版本历史作证。

建议：交付说明中显式确认甲方接受代理/合成题口径；若要求人类工程师签核，需要补充真实人类工程师的构建或复核记录。

### R-08（低）文档/证据声明与最终产物存在不一致

位置与事实：

- `README.md:108`、`evidence/README.md:26`、`evidence/README.md:44` 声称日志已对外部路径/回环地址脱敏；但最终 `evidence/run-all.log` 第 3、69、134、181、227 等行的 `app=...` 仍包含以 `E:\` 开头的本机绝对路径。逐轮 `evidence/runs/*/orchestrator.log` 的 `app=<app>` 确实经过脱敏，问题集中在聚合日志。
- `verifier/README.md:44` 将 F02-07 描述为“同版本并发五写四冲突”；实际 `verifier/checks.mjs:372-390` 只有 4 个 PATCH（A/B/C/D），断言为 1 个 200 加 3 个 409；`RUBRIC.md:28` 写的是 4 个 PATCH，正确。
- `evidence/README.md:3-8` 给出的命令 `node run-all.mjs` 本身不会生成或更新 `evidence/run-all.log`；`verifier/run-all.mjs:103-112` 只写 `evidence/verifier-matrix.json`。现有聚合日志显然来自外部重定向/捕获，按文档单独执行命令会留下过期日志或没有日志。
- `verifier/README.md:17` 称 `verification-output/` 不随包分发，但当前 `verifier/verification-output/` 仍存在，并保留了较早的开发运行（如 `control3-check` 等）。若按目录原样打包，会把这些旧输出一起交付。
- `evidence/README.md:43` 称 `build.log`、`typecheck.log` 是每轮原始输出；使用 `--no-build` 的 initial-run2、reference-run2 目录中没有这两个文件（只有 `db-setup.log`、`orchestrator.log`、`results.json`）。这是参数使然，但该表述未注明。
- 复核开始时 `README.md:117`、`PROVENANCE.md:22`、`RUBRIC.md:71` 引用的 `verifier/INDEPENDENT-REVIEW.md` 尚不存在；本报告写入后该引用才成立。

### R-09（低）局部覆盖细节与一处恒真断言

位置：`verifier/checks.mjs:512`（F04-03）、`:429-436`（F03-03）、`:455-462`（F03-06）、`:219-240`（F01-04/F01-05/F01-06）。

- F04-03 第 512 行 `assert(job1AfterB.pickup_slot === qJob(1).pickup_slot, ...)` 把先前读取的 job1 行与断言时再次读取的同一行比较，未对照切单前基线；即使 job1 取件时段已被改变，只要两次读取之间没有再变，该断言仍会通过。该断言没有实际检查“job1 未被写入”的取件时段部分。
- F03-03 只核对 `saved-version` 和 `saved-pickup`，未核 `saved-rush`、`saved-note`、`saved-status`；F03 也未覆盖“详情保存后另一个已打开看板是否更新”或“看板推进后已打开的详情是否更新”，F03-06 只查公开 API 而未查公开 HTML 页面。
- F01-04/F01-05/F01-06 只检查 HTTP 状态，未检查 API 错误响应体是否带出内部数据；F01-03 对页面错误体的检查也只覆盖 `SECRET4`。

### R-10（低）运行器在失败候选上的诊断承受能力与端口假设

位置：`verifier/checks.mjs:275-286`、`:419-436`、`:539-553`、`:645-664`；`verifier/run.mjs:36`、`:157-170`；`verifier/run-all.mjs:15-24`。

多处页面创建、数据库预备、POST 新建、`res.json()` 等操作位于 `record()` 之外。若候选实现破坏了登录、页面加载、创建或 JSON 响应，`runChecks` 会整体抛错，`run.mjs` 走异常路径退出 2，可能不生成 `results.json`，从而丢失逐项 FAIL 诊断。固定端口 3440-3448（单跑默认 3419）也没有端口占用预检或显式失败提示。最终矩阵未出现这类异常，但诊断边界是脆弱的。

## 4. 断言是否独立于实现

结论：**在业务函数调用与主要观察源层面独立，在数据构建/依赖和部分 UI 形式层面不完全独立**。

- 独立的部分：`checks.mjs` 没有导入 `app/actions.ts`、`lib/repo.ts` 或任何应用业务模块；公开 API 键集、种子期望值、价格、库存、版本与审计计数直接写在 verifier 中或从独立 SQLite 查询读取；页面/API/RSC 用 HTTP 原始响应，浏览器状态用 Playwright，落库结果用 SQLite 直查；`data-testid` 只用于定位，且 TASK 明确要求不修改测试定位约定。
- 不独立的部分：`better-sqlite3` 从被测应用 `node_modules` 加载（R-05）；种子、schema、`db:setup`、`typecheck`、`build` 与被测应用同源且无哈希校验（R-05）；F01-08/F02-03 对初始/参考 UI 的属性和文案有形式依赖（R-02）。
- 证据边界：本次复核没有对应用内部函数建立新的调用链，也没有阅读到 verifier 直接调用应用内部状态的代码；上述判断来自已读取的 `checks.mjs`、`run.mjs` 与相关应用代码。

## 5. 第 5 条 AC（来源与授权）与合成数据边界

- 来源说明：`PROVENANCE.md` 给出了订单、作者、制作日期、生成方式、场景与数据来源、文件级对应关系；`README.md` 给出包内容、缺陷构造、参考解/异解/controls 的来源。文档明确写明本包为 AsterCode 原创、AI 代理参与、未复制真实项目。
- 授权：`LICENSE-ORIGINAL.md` 对原创代码、题目、文档、测试、合成数据与证据授予非独占、全球、免版税许可，明确覆盖验收/评测/AI 训练/微调/评测/改写与衍生作品，并对第三方与名称/商标作出限制。`THIRD_PARTY.md` 覆盖 npm 依赖与 Playwright Chromium/Node/SQLite 的许可归属。
- 依赖核对：本复核从 workspace 与 verifier 的已安装 `node_modules` 枚举到 33 个 `name@version`，其名称、版本与 `license` 字段与 `THIRD_PARTY.md:24-56` 列出的 33 行一致。
- 合成数据边界：`workspace/data/seed.json` 中邮箱均使用 `.example`，电话均为 `555-01xx`，人员、客户、工单、备注与 token 为虚构内容；`workspace/.env.example` 只有注释，没有密钥；在已读取的源码与文档中未发现真实生产数据、真实支付/邮件配置或有效外部凭据。对 workspace/reference/alt/controls/verifier/evidence 的文件扩展名枚举未发现外部位图、字体、音频、视频或矢量素材（截图目录除外）。
- 缺口：来源与授权文件在文档层面满足 AC5 的“附来源与授权说明”，合成数据边界也写得诚实、可核对；但“原创、未复制”只有自述，没有第三方来源扫描或代码历史证据；AC3/AC5 所对应的“资深工程师/工程师独立复核”口径风险见 R-07。本复核未做全二进制/全依赖漏洞扫描，也未对每个依赖的 LICENSE 原文逐行比对，只读取了包元数据与文档。

## 6. 文档、命令、证据路径一致性

一致项：README/TASK 的安装、迁移、构建、启动命令与 `workspace/package.json` 的脚本一致；`verifier` README 的 `--app`、`--label`、`--out`、`--port`、`--no-build`、`--no-screenshots` 参数在 `run.mjs` 中均有解析；`run-all.mjs` 的九个运行标签与最终 `evidence/runs/` 的九个目录一一对应；最终矩阵的 36 项、各运行通过数、失败 ID 与逐轮 `results.json` 的计数一致；`clean-install.log` 记录的 `npm ci`→`db:setup`→`typecheck`→`build` 四个步骤均以 `EXIT=0` 结尾（本复核只读取该日志，未重跑）。

不一致项：`README.md:39` 与 Next.js 默认 hostname 的冲突、`run-all.log` 未脱敏的绝对路径、`verifier/README.md:44` 的“五写四冲突”、`run-all` 不写聚合日志、`verification-output/` 仍在目录中、第二轮缺少 build/typecheck 日志等，均见 R-06 与 R-08。复核开始时 `INDEPENDENT-REVIEW.md` 的不存在也在 R-08 中记录；本报告落盘后该路径存在。

## 剩余风险

- 运行环境：最终矩阵只在当前 Windows 11、Node v22.22.2、Next.js 15.5.31、本机 Chromium 上观察到；本复核未进行跨 OS、跨 Node/Next 版本或不同 Chromium 版本的复现。`clean-install.log` 只覆盖 workspace 的干净安装，reference/alt/controls 依赖已有 `node_modules`。
- 稳定性：initial 与 reference 各有两次逐项一致的运行，alt 与四个 controls 各一次；未观察到偶发失败，但不能据此推断高负载或慢机下不会波动。检查中存在固定 `sleep(400)`、多段 6-20 秒轮询与固定端口，见 R-10。
- 顺序耦合：断言共享同一 SQLite 库与同一服务进程，前置步骤失败会改变后续失败集合；初始基线的 19 项失败包含联动（如 F02→F04），这不是错误，但降低了单个断言失败的独立可诊断性。
- 安全/认证边界：角色选择 Cookie 是演练认证，无密码、无会话轮换；本复核未把它当作生产认证评估。R-06 的监听地址若不修正，演练认证可能暴露到非回环接口。
- 来源与签核：R-07 的来源/工程师口径只能由订单双方确认；本复核无法提供第三方人类工程师签核。
- 证据时点：本报告对应 `generatedAt=2026-12-28T17:24:11.485Z` 的最终矩阵与当次文件状态；之后若再有代码、种子、verifier 或文档改动，需要重新复核。

## 声明

本复核为职责分离的代理复核，不是第三方人类工程师签核。
