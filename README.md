# 资源拆包站

登记模块拆包记录，核对分片前后的加载体积与下载耗时变化。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 交接核验（依赖切换生产复查）

针对“按锁定依赖构建后，工作台首开取得应用脚本、图册首开取得图册脚本、点击沿线才取得剖面脚本”的
真实加载链，新增了独立的**交接核验**模块（侧边栏「交接核验」，路由 `/handover`），并在
「供应商库」页面内嵌交接实际结果面板、在「入口清单」的 `ENTR-HO-*` 记录上提供派发入口。

### 两份仍可实际访问的发布（同一交接号 HJ-0001）

```text
frontend/public/releases/
├── reporter.js                     # 发布页零依赖探针：记录请求发出/到达/中断
├── build-manifest.json             # build:releases 生成的锁与脚本哈希清单
├── locks/
│   ├── old.package-lock.json       # 旧锁：vue 3.4.21（真实 npm 锁文件，含 integrity）
│   └── new.package-lock.json       # 新锁：vue 3.5.13（更换依赖后的真实锁文件）
├── old/                            # 旧依赖锁构建发布 rel-old-lock-3.4.21
│   ├── release.json                # 发布清单：锁 sha256、三阶段脚本路径与期望构建标记
│   ├── index.html + app.js         # 阶段①工作台首开：应用脚本（OLD-LOCK-VUE-3.4.21）
│   ├── desk.html + desk.js         # 阶段②图册首开：图册脚本
│   └── profile.js                  # 阶段③点击沿线：动态 import 的剖面脚本
└── new/                            # 新依赖锁构建发布 rel-new-lock-3.5.13（NEW-LOCK-VUE-3.5.13）
    └── （同构三阶段，脚本标记与哈希不同）
```

- 校验两次发布是否各自与锁文件一致：`cd frontend && npm run build:releases`
  （核对 lockfileVersion、锁内 vue 版本、integrity、锁 sha256 与脚本内嵌构建标记，并写
  `build-manifest.json`）。
- 开发时 `npm run dev`（5173）与 `npm run preview`（4173）都会通过 Vite 插件挂载同一套
  交接台账 API；也可以运行独立单元 `npm run handover:api`（或 `node backend/handover-server.mjs`，
  默认 5180），它同时提供 API 与 `public/`、`dist/` 静态发布。

### 业务规则与场景闭环

- **从已领用供应记录出发**：种子在供应商库追加 `VEND-HO-OLD-WB / VEND-HO-OLD-ALBUM /
  VEND-HO-NEW-WB / VEND-HO-NEW-ALBUM` 四条已确认领用记录（工作台种子 `src/data/seed.ts`），
  交接台账 `src/handover/seed.json` 据此登记四份许可与工作位信号。
- **入口清单派发同一次真实复查**：`ENTR-HO-OLD / ENTR-HO-NEW` 对应派发
  `DSP-HJ0001-OLD / DSP-HJ0001-NEW`；也可在交接台选择入口记录、以当前工作位新建派发。
  派发资格要求证据来自同一交接号、同一发布、**同一工作位自己**打开的真实页面或真实 fetch，
  且脚本构建标记与对应锁一致。
- **三阶段证据只追加**：发布页 `reporter.js` 在脚本请求发出前同步落 `access-started`，
  到达/中断落 `script-arrived / request-interrupted`（含 HTTP 状态、字节、构建标记、耗时、
  工作位、attemptId）；交接台「执行三阶段真实复查」另用 `fetch` 取脚本并计算 sha256。
  所有事件进追加式台账，任何复查只新增记录，**不复制最新结果覆盖原记录**。
- **撤回与在途原访问**：撤回 `DSP-HJ0001-OLD` 会把关联旧许可标记为已撤回并保留派发/证据。
  若接班人的旧图册请求已真实发出但响应未回时经办人「再次提交办理（保持原选择）」，引擎
  （`src/handover/engine.ts`）判定不能按撤回的旧许可办结，在待办生成
  `TODO-DSP-HJ0001-OLD-ORIGINAL`：标题即「原访问确已开始但不能办结」，正文记录已开始/
  已完成/在途/中断阶段与时间；请求随后真正完成或中断，只把真实结局投影到待办事实。
  若原访问在撤回前已完成且标记一致、工作位持有信号，则可新增
  `original-access-old-license` 办结记录（撤回派发本身不复活）。
- **新工作位闸门**：切换到 `WS-NEW-0002` 或「新建空白工作位」（全新 BrowserContext 同理）
  后打开同名旧图册，真实脚本仍会加载并留证，但资格闸门因「从未接收旧许可信号 + 旧许可已撤回」
  生成 `TODO-BLOCK-...` 拦截待办，不按旧许可办理；该工作位必须自己打开**新版图册**并点击沿线，
  其本人的三阶段页面证据才能办结新版派发。
- **跨工作位共享**：API 模式台账文档持久化在 `backend/runtime/handover-doc.json`
  （事件另追加 `handover-events.jsonl`，目录已被 `.gitignore` 排除），多个浏览器上下文共享
  撤回/派发状态；API 不可用时自动回退 `localStorage`（`chunk-station:handover-state-v1`
  与 `chunk-station:handover-ingest-v1`），单工作位流程仍完整。交接台「重置场景」或
  `POST /api/handover/reset` 可恢复标准种子。
- 浏览器控制台暴露 `window.__HANDOVER__` 门面（`src/handover/facade.ts`），可直接驱动
  `reset / setWorkstation / dispatchFromEntry / withdraw / resubmit / claimLicense /
  probeDispatch / ingest / getState`，便于自动化复查。

### 手工核验路径

1. `cd frontend && npm ci && npm run dev`，打开 `http://127.0.0.1:5173/handover`。
2. 在两张发布卡分别点「打开旧/新工作台」「打开旧/新同名图册」，图册中点「查看沿线剖面」，
   观察证据台账出现三阶段事件与 OLD/NEW 构建标记。
3. 对 `DSP-HJ0001-OLD` 点「撤回派发」；可在 DevTools/网络节流或自动化拦截
   `**/releases/old/profile.js` 制造在途请求，再点「再次提交办理（保持原选择）」，
   查看待办 `TODO-DSP-HJ0001-OLD-ORIGINAL`。
4. 切换工作位 `WS-NEW-0002`，打开旧同名图册并点击：出现拦截待办；再打开新版图册点击，
   为当前工作位派发/办理新版复查，三阶段芯片转 ✓ 后派发办结。
5. 打开 `/vendor`：页面顶部「供应商库 · 交接核验实际结果」面板按领用记录列出旧版请求的
   实际脚本结果；原领用行的「打开交接发布 / 交接核验台」同样可用。

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 模块登记 | `module` | 模块登记 | 模块路径、导出符号、依赖数量 |
| 拆分策略 | `split` | 拆分策略 | 策略名称、分割依据、产出数量 |
| 导入图谱 | `imports` | 导入图谱 | 源模块、目标模块、导入方式 |
| 公共抽离 | `shared` | 公共抽离 | 抽离模块、复用次数、抽离体积 |
| 供应商库 | `vendor` | 供应商库 | 库名、版号、按需状态 |
| 入口清单 | `entry` | 入口清单 | 入口路径、挂载路由、首次加载 |
| 动态导入 | `dynamic` | 动态导入 | 目标模块、导入条件、触发方式 |
| 体积统计 | `size` | 体积统计 | 分片编号、压缩前、压缩后 |
| 死码检测 | `dead` | 死码检测 | 文件路径、函数名、引用链 |
| 循环依赖 | `cycled` | 循环依赖 | 起始模块、循环路径、依赖长度 |
| CSS抽离 | `extract` | CSS抽离 | 样式文件、提取规则、生成路径 |
| 文件名哈希 | `hashes` | 文件名哈希 | 原始路径、哈希算法、指纹字符 |
| 运行时块 | `runtime` | 运行时块 | 块标识、包含清单、更新标记 |
| 异步分块 | `async_chunk` | 异步分块 | 分块名称、触发路由、预加载标记 |
| 源码映射 | `sourcemap` | 源码映射 | 源映射文件、映射类型、覆盖模块 |
| 拆包报告 | `report2` | 拆包报告 | 报告标题、分析版本、改善建议 |
| 版本对比 | `compare2` | 版本对比 | 基准版本、对比版本、体积差异 |
| 压缩实验 | `brotli` | 压缩实验 | 算法名称、原体积、压缩体积 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `chunk-station:entries` 这一项，或调用 `resetModule(模块)`。
