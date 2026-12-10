# 交接核验后端运行时

本目录是「交接核验」的共享台账独立启动单元，零第三方依赖（Node 内置 `http` / `fs`）。

- `../frontend/handover/handover-runtime.mjs`：台账文档存储、追加事件 API、Connect/Vite 中间件与静态服务（Vite 配置直接复用）。
- `handover-server.mjs`：独立启动入口（默认 `http://127.0.0.1:5180`）。
- `runtime/`：运行期数据目录，已在仓库根 `.gitignore` 的 `/backend/runtime/` 中排除：
  - `handover-doc.json`：交接状态文档（派发、许可、待办、办结、事件）；
  - `handover-events.jsonl`：发布页探针事件的只追加日志。

前端 `frontend/vite.config.ts` 在 `npm run dev` 与 `vite preview` 时直接挂载同一个中间件，
因此按 README 的标准方式启动前端即可获得跨浏览器工作位共享的交接台账；
API 不可用时前端自动回退到浏览器 localStorage，单工作位流程仍可完整办理。

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/handover/ping` | 台账服务探测 |
| GET | `/api/handover/doc` | 读取 `{ state, events }` |
| PUT | `/api/handover/state` | 保存引擎计算后的状态文档 |
| POST | `/api/handover/events` | 追加发布页真实脚本事件（对象或数组，按 id 去重） |
| POST | `/api/handover/reset` | 重置为 `frontend/src/handover/seed.json` 标准场景 |

种子场景与前端领域引擎共用 `frontend/src/handover/seed.json`，规则实现位于
`frontend/src/handover/engine.ts`（纯函数，不依赖 DOM）。
