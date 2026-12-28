# RUBRIC · 验收 rubric 与断言映射

本 rubric 与 `verifier/checks.mjs` 中的 36 项断言一一对应。每题没有部分分：**36 项必须全部 PASS**；任一失败即整题不通过。正确性、隔离、并发、回归与移动布局同等计入；本任务不设置机器毫秒阈值，性能关注点是缓存/刷新范围、重复提交与并发写入不产生重复落库。

- 证据根：`evidence/runs/`。表中 `reference-run1#F01-01` 表示 `evidence/runs/reference-run1/results.json` 中 `id=F01-01` 的结果。
- 截图位于对应运行的 `screenshots/`；不是每项都有截图，完整值以 `results.json` 为准。
- 运行器入口：`verifier/run.mjs`；矩阵入口：`verifier/run-all.mjs`；矩阵汇总：`evidence/verifier-matrix.json`。
- Oracle 均来自独立于应用内状态的数据源：HTTP 状态与原始响应、SQLite 直查、浏览器 DOM/storage、Playwright 交互后的可见状态。

## 逐项断言

| ID | 前置 | 操作 | 期望 | Oracle/判据 | 反例 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| F01-01 | 已生成种子库，T1 为 FP-1040 有效码 | 匿名 GET `/track/T1` | 200，含公开标题与公开进度，不含内部备注/联系人/客户名/非公开字段名 | 原始 HTML 与 RSC Flight 文本 + 非公开词表 | initial、css-only 对照失败 | reference-run1#F01-01；initial-run1#F01-01 |
| F01-02 | 同上 | 匿名 GET `/api/tracking/T1` | 顶层键恰为 publicRef/title/status/pickupSlot/notes/updatedAt；notes 仅 body/createdAt 且只含公开回复 | API JSON 键集与值；与种子对照 | initial、css-only 对照失败 | reference-run1#F01-02 |
| F01-03 | T4 为 FP-1043 已撤销码 | 匿名 GET `/track/T4` | 404，错误页无内部备注/联系方式 | HTTP 状态 + 响应文本 | initial 返回 200 并泄露；css-only 对照失败 | reference-run1#F01-03 |
| F01-04 | 同上 | 匿名 GET `/api/tracking/T4` | 404，错误体不含内部数据 | HTTP 状态 + 响应体 | initial 返回 200；css-only 对照失败 | reference-run1#F01-04 |
| F01-05 | 任意 | 分别访问 `/track/not-a-token` 与 `/api/tracking/not-a-token` | 两侧均 404 | HTTP 状态 | 无一正确实现应通过 | reference-run1#F01-05 |
| F01-06 | 24 个 0 的不存在码 | 分别访问页面与 API | 两侧均 404 | HTTP 状态 | 同上 | reference-run1#F01-06 |
| F01-07 | 员工会话 Cookie 已登录 | 带 Cookie GET 公开查件页与 API | 仍只返回公开投影；员工 Cookie 不扩大字段 | 响应文本/JSON 键集 | initial、css-only 对照失败 | reference-run1#F01-07 |
| F01-08 | T1 页面已打开 | Playwright 读取可见文本、本地/会话存储、全部元素属性值 | 可见文本、storage、DOM 属性值均无内部数据/非公开字段名 | 浏览器运行时状态 | initial（可见内部备注）、css-only 对照（HTML 仍带数据）不通过 F01 家族 | reference-run1#F01-08；reference-run1/screenshots/f01-tracking.jpg |
| F02-01 | 员工 A 与 B 均打开 FP-1040 v3；A 先改取件时段 | A 填新时段并保存 | A 成功；DB 取件时段为新值，版本 +1，最新审计版本=数据版本 | 动作后直查 SQLite | 未加版本的写入会在后续 F02 暴露；本项为流程前置 | reference-run1#F02-01 |
| F02-02 | A 已保存，B 仍持有 v3 页面 | B 勾加急并保存 | B 得到冲突；DB 保留 A 取件时段、加急仍 0、版本不增、审计不增 | SQLite 行与审计计数 | initial、no-version-check 对照失败 | reference-run1#F02-02 |
| F02-03 | B 的旧页提交刚失败 | 检查冲突面板 | 显示 VERSION_CONFLICT、当前取件时段、当前版本数字、当前加急的否定语义 | 可见语义（接受 vN/版本 N、false/否等） | initial、no-version-check 对照无面板 | reference-run1#F02-03；screenshots/f02-conflict.jpg |
| F02-04 | B 冲突后 | 硬刷新，保留 A 的时段，重新勾加急并保存 | 最终取件时段=A、加急=1、版本比 A 保存后 +1、审计仅 +1 且最新版本与行版本一致 | SQLite 行/审计 | initial、no-version-check 对照失败 | reference-run1#F02-04 |
| F02-05 | job3 当前版本已知 | 旧版本、缺失、null 的 expectedVersion 分别 PATCH `/api/jobs/3` | 旧版本 409/VERSION_CONFLICT/current；缺失 400；null 400/409；行与审计均不变 | HTTP 状态、JSON、SQLite | initial、no-version-check 对照失败（返回 200 或错误码） | reference-run1#F02-05 |
| F02-06 | job5 已取件，当前 v5，传 v4；job3 可推进 | 旧版本 advance job5；缺失/null advance job3 | job5 409/VERSION_CONFLICT；缺失 400；null 400/409；状态/版本/审计不变 | HTTP 状态、JSON、SQLite | initial 返回 ALREADY_DONE；no-version-check 对照返回非冲突码 | reference-run1#F02-06 |
| F02-07 | job3 当前版本已知 | 同一 expectedVersion 并发发 4 个 PATCH | 恰 1 个 200、3 个 409/VERSION_CONFLICT；版本仅 +1；审计仅 +1 且版本一致 | HTTP 状态集合、SQLite 并发后状态 | initial 四个 200；no-version-check 对照四个 200 | reference-run1#F02-07 |
| F03-01 | job1 处于印刷中 | 看板点击推进状态，等待动作成功 | 看板卡片无需硬刷新变为可取件；DB 状态与版本已提交 | Playwright 文案 + SQLite | initial 仅 DB 更新、卡片仍旧；board-only 对照此项应通过（覆盖它的详情缺陷） | reference-run1#F03-01；screenshots/f03-board.jpg |
| F03-02 | 上一项之后 | 硬刷新看板 | 显示可取件，DB 一致 | 页面文本 + SQLite | 用于证明动作已成功而非测试竞争 | reference-run1#F03-02 |
| F03-03 | job1 详情页打开 | 改取件时段、取消加急、改备注并保存 | 成功提示后已保存快照的版本/取件时段/加急/备注/状态立即更新；DB 同步 | 快照 DOM + SQLite | initial、board-only-refresh 对照失败 | reference-run1#F03-03；screenshots/f03-detail.jpg |
| F03-04 | 另一个已登录浏览器上下文 | 打开同一详情 | 读到与 DB 相同的版本与取件时段 | 页面文本 + SQLite | 用于确认写入确实提交，而非只更新当前客户端 | reference-run1#F03-04 |
| F03-05 | F03 看板推进与详情保存前后 | 比较 SQLite inventory 六行 | 纸墨库存完全不变 | SQLite inventory 行 | 若保存路径误触库存，将失败 | reference-run1#F03-05 |
| F03-06 | job1 取件时段已更新 | GET 公开查件 API 与 HTML 页面 | 两者都返回新取件时段（API 兼容两版形状，仅回归） | API JSON + HTML | 用于确认读模型不陈旧；F01 另行校验白名单 | reference-run1#F03-06 |
| F04-01 | 工作台打开 job1，输入唯一草稿 | 鼠标切到 job2 标签 | 标题、备注、取件时段、加急均为 job2；焦点不在旧 textarea | DOM 值与 activeElement | initial、clear-display-old-target 对照失败 | reference-run1#F04-01；screenshots/f04-after-switch.jpg |
| F04-02 | 仅切单，未保存 | 切单后直查 job1/job2 行与审计 | 两单行、审计计数不变，草稿不在审计明细中 | SQLite | 若切单触发写入会失败 | reference-run1#F04-02 |
| F04-03 | 切到 job2 后不重新输入；已记录 job1 基线 | 直接保存 | job2 版本 +1 且内容保持 job2 自己的备注/取件时段、审计 +1；job1 的备注/取件时段/审计不变；审计无草稿 | SQLite 行/审计 | initial（写入 A 草稿）、clear-display-old-target（写到旧 job1）失败 | reference-run1#F04-03 |
| F04-04 | job1 输入草稿，焦点移到 job2 标签 | 键盘 Enter 切单 | 加载 job2 自有备注；焦点不在旧 textarea | DOM 值 + activeElement | initial、clear-display-old-target 对照失败 | reference-run1#F04-04 |
| F04-05 | 两个店主上下文各自打开 job1；A 输入未保存草稿，B 改取件时段并保存 | A 用旧版本提交 | B 的取件时段保留，A 草稿未落库/未入审计，版本与审计不增 | SQLite 行/审计 | initial、no-version-check、clear-display-old-target 对照失败 | reference-run1#F04-05 |
| F04-06 | 上一项 A 提交之后 | 检查 A 页面 | 显示 VERSION_CONFLICT 与当前取件时段 | 可见文案 | initial、no-version-check 对照无冲突面板 | reference-run1#F04-06；screenshots/f04-stale-conflict.jpg |
| REG-01 | 匿名上下文 | 访问 /staff/board、员工 GET/POST/PATCH/advance API | 页面重定向到员工登录；API 返回 401 | HTTP 状态/Location | 破坏登录门禁将失败 | reference-run1#REG-01 |
| REG-02 | 顾清/周砚分别登录 | 前台被拒改备注/推进、印工被拒改时段；前台合法改时段+加急、印工合法改备注+推进 | 禁止项 403 且行/审计不变；允许项 200 并逐次版本 +1，最终状态正确 | HTTP 状态/SQLite | 破坏角色边界或误伤允许路径将失败 | reference-run1#REG-02 |
| REG-03 | 顾清已登录 | GET 未受旧页影响的 job5 | 返回员工视图：公开回复与内部协作信息均可读 | API JSON | 若修复 F01 时把员工读模型也错误收窄将失败 | reference-run1#REG-03 |
| REG-04 | 匿名 | 三个报价 API 请求（普通、加急、数量 9） | 7140 分、8034 分、400 | API JSON/状态 | 报价回归 | reference-run1#REG-04 |
| REG-05 | 所有编辑后 | 读取库存六行 | 与种子完全一致 | SQLite | 若保存路径误触库存将失败 | reference-run1#REG-05 |
| REG-06 | 店主已登录 | POST 新建 80 份森林纸/大豆墨工单 | 201；FP-1045；6260 分；森林纸 2600→2513；大豆墨 90→88；生成有效 24 位 token；审计 job.create v1 | HTTP/JSON/SQLite | 新建流程回归 | reference-run1#REG-06 |
| REG-07 | 新工单 token 已知 | 匿名访问其查件页与 API | 200，页面含标题，API 含 FP-1045 | HTTP/DOM/JSON | 初始因 F01 泄漏不在本回归判定；参考解需保持可访问 | reference-run1#REG-07 |
| REG-08 | job4 初始已收件 v1 | 连续两次 POST 推进状态 | 收到→打样→印刷；版本 1→2→3；最新审计 detail/version 对应 | HTTP/SQLite | 状态流回归 | reference-run1#REG-08 |
| REG-09 | 390×844 视口 | 打开 T1 查件页 | scrollWidth ≤ 视口宽 +1；状态可见 | 浏览器几何量 | 响应式回归 | reference-run1#REG-09；screenshots/reg-mobile.jpg |

## 通过判定与对照矩阵

| 实现 | 预期结果 | 失败家族 | 作用 |
| --- | --- | --- | --- |
| `workspace/` 初始 | 不通过（退出 1） | F01、F02、F03、F04 各有失败 | 证明四条缺陷可稳定复现 |
| `reference/` | 通过（退出 0，36/36） | 无 | 参考解 |
| `alt/` | 通过（退出 0，36/36） | 无 | 不同正确机制不误杀 |
| `controls/css-redaction-only` | 不通过（退出 1） | F01 | CSS 隐藏不能替代投影与撤销校验 |
| `controls/no-version-check` | 不通过（退出 1） | F02（并联动 F04 旧页场景） | 不能靠界面禁用按钮代替服务端版本校验 |
| `controls/board-only-refresh` | 不通过（退出 1） | F03-03 | 只刷新看板不刷新详情不能通过 |
| `controls/clear-display-old-target` | 不通过（退出 1） | F04（显示、版本与目标） | 只清空显示不能替代按工单隔离草稿与提交目标 |

两次 `initial` 与两次 `reference` 的逐项 PASS/FAIL 映射必须一致，见 `verifier-matrix.json` 的 `stability`。verifier 以固定顺序执行场景，每次运行前由 `run.mjs` 重新执行 `db:setup`；重复运行不依赖上一轮残留数据。

## 设计边界说明

- `F01-05`/`F01-06` 在初始与参考解都应 PASS，它们证明 404 统一性没有被修好 F01 的其他部分偶然破坏。
- `F03-06` 兼容初始与参考解两种 API 形状，只作为读模型新鲜度回归，不与 `F01-02` 的严格白名单重复计数。
- `REG-03` 使用未被旧页冲突覆盖的 job5，避免初始缺陷链把员工读模型回归误判为失败。
- 反例命名中的家族失败来自真实矩阵运行；`no-version-check` 还会让依赖版本冲突的 F04-05/F04-06 失败，这是共享版本契约的预期联动，不影响对照结论。
- 独立复核报告见 `verifier/INDEPENDENT-REVIEW.md`（结论 GAPS FOUND）；逐项修复与仍适用的风险见 `verifier/REVIEW-RESPONSE.md`。本复核为职责分离的代理复核，不是第三方人类工程师签核。
