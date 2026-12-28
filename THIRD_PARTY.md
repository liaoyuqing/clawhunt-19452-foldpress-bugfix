# THIRD_PARTY · 第三方依赖、版本与许可证

本包只需要以下公开 npm 包；它们来自 npm 公共注册表，并通过各目录的 `package-lock.json` 锁定版本。AsterCode 不宣称对这些第三方内容扩授；各许可证以包内 `LICENSE`/`NOTICE` 原文为准。

## 直接依赖

| 包 | 版本 | 许可证 | 用途 |
| --- | --- | --- | --- |
| `next` | 15.5.31 | MIT | App Router、构建、运行时 |
| `react` / `react-dom` | 19.1.10 | MIT | UI 运行时 |
| `better-sqlite3` | 13.2.0 | MIT | 本机 SQLite 数据库绑定；内嵌 SQLite，SQLite 为 Public Domain |
| `typescript` | 5.9.3 | Apache-2.0 | 类型检查 |
| `@types/node` | 22.20.8 | MIT | Node 类型 |
| `@types/react` / `@types/react-dom` | 19.1.10 / 19.1.7 | MIT | React 类型 |
| `@types/better-sqlite3` | 9.6.0 | MIT | better-sqlite3 类型 |
| `playwright` | 1.66.1 | Apache-2.0 | verifier 的浏览器自动化 |

## 可通过 `package-lock.json` 复现的完整安装清单

以下清单由已安装的各包 `package.json` 的 `license` 字段汇总（2026-12-29 实测）。源地址为 npm 公共注册表对应包页面。安装平台不同可能解析到同许可证家族的平台专用可选包。

| 包 | 版本 | 许可证 | 源 |
| --- | --- | --- | --- |
| `@emnapi/runtime` | 1.11.3 | MIT | https://www.npmjs.com/package/@emnapi/runtime |
| `@img/colour` | 1.1.0 | MIT | https://www.npmjs.com/package/@img/colour |
| `@img/sharp-wasm32` | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later AND MIT | https://www.npmjs.com/package/@img/sharp-wasm32 |
| `@img/sharp-win32-x64` | 0.35.6 | Apache-2.0 AND LGPL-3.0-or-later | https://www.npmjs.com/package/@img/sharp-win32-x64 |
| `@next/env` | 15.5.31 | MIT | https://www.npmjs.com/package/@next/env |
| `@next/swc-win32-x64-msvc` | 15.5.31 | MIT | https://www.npmjs.com/package/@next/swc-win32-x64-msvc |
| `@swc/helpers` | 0.5.15 | Apache-2.0 | https://www.npmjs.com/package/@swc/helpers |
| `@types/better-sqlite3` | 9.6.0 | MIT | https://www.npmjs.com/package/@types/better-sqlite3 |
| `@types/node` | 22.20.8 | MIT | https://www.npmjs.com/package/@types/node |
| `@types/react` | 19.1.10 | MIT | https://www.npmjs.com/package/@types/react |
| `@types/react-dom` | 19.1.7 | MIT | https://www.npmjs.com/package/@types/react-dom |
| `better-sqlite3` | 13.2.0 | MIT | https://www.npmjs.com/package/better-sqlite3 |
| `caniuse-lite` | 1.0.30001835 | CC-BY-4.0 | https://www.npmjs.com/package/caniuse-lite |
| `client-only` | 0.0.1 | MIT | https://www.npmjs.com/package/client-only |
| `csstype` | 3.2.4 | MIT | https://www.npmjs.com/package/csstype |
| `detect-libc` | 2.1.2 | Apache-2.0 | https://www.npmjs.com/package/detect-libc |
| `nanoid` | 3.3.20 | MIT | https://www.npmjs.com/package/nanoid |
| `next` | 15.5.31 | MIT | https://www.npmjs.com/package/next |
| `node-addon-api` | 8.9.2 | MIT | https://www.npmjs.com/package/node-addon-api |
| `picocolors` | 1.1.1 | ISC | https://www.npmjs.com/package/picocolors |
| `playwright` | 1.66.1 | Apache-2.0 | https://www.npmjs.com/package/playwright |
| `playwright-core` | 1.66.1 | Apache-2.0 | https://www.npmjs.com/package/playwright-core |
| `postcss` | 8.4.31 | MIT | https://www.npmjs.com/package/postcss |
| `react` | 19.1.10 | MIT | https://www.npmjs.com/package/react |
| `react-dom` | 19.1.10 | MIT | https://www.npmjs.com/package/react-dom |
| `scheduler` | 0.26.0 | MIT | https://www.npmjs.com/package/scheduler |
| `semver` | 7.8.6 | ISC | https://www.npmjs.com/package/semver |
| `sharp` | 0.35.6 | Apache-2.0 | https://www.npmjs.com/package/sharp |
| `source-map-js` | 1.3.0 | BSD-3-Clause | https://www.npmjs.com/package/source-map-js |
| `styled-jsx` | 5.1.6 | MIT | https://www.npmjs.com/package/styled-jsx |
| `tslib` | 2.9.1 | 0BSD | https://www.npmjs.com/package/tslib |
| `typescript` | 5.9.3 | Apache-2.0 | https://www.npmjs.com/package/typescript |
| `undici-types` | 6.21.0 | MIT | https://www.npmjs.com/package/undici-types |

## 未随包分发的工具与运行时

- **Playwright Chromium**：不随仓库分发，由 `npx playwright install chromium` 在验收环境安装；Chromium 及其第三方组件受各自 BSD 风格许可与 NOTICE 约束。Playwright 本身为 Apache-2.0。
- **Node.js**：验收环境运行时，不在仓库中分发；Node.js 使用 MIT 及其组件许可证。
- **SQLite**：随 `better-sqlite3` 原生绑定提供，Public Domain。

## 字体、图像、音频与设计素材

- 无外部字体文件、图片、图标库、插画、录音、视频或第三方设计稿。
- 界面字体使用操作系统自带的中文字体回退栈，不随包分发字体文件。
- `workspace/`、`reference/`、`alt/` 与 `controls/` 中的界面视觉元素均为原创 CSS 与文字。

## 获取完整许可证文本

在安装依赖后，各包的许可证原文位于对应 `node_modules/<package>/LICENSE*` 或 `NOTICE*`。本清单仅做目录级说明，不替代许可证原文。
