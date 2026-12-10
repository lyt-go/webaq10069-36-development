#!/usr/bin/env node
/**
 * 交接核验独立运行单元：共享台账 API（/api/handover/*）+ 两份发布静态文件
 * （frontend/public/releases）+ 可选的前端生产构建（frontend/dist）。
 *
 * 通常开发核验仍使用 `cd frontend && npm run dev`（Vite 已内置同一中间件）。
 * 本服务器用于不经过 Vite 的多工作位复查或部署演示：
 *   node backend/handover-server.mjs            # 默认 127.0.0.1:5180
 *   HANDOVER_PORT=5200 node backend/handover-server.mjs
 */
import { startHandoverServer } from '../frontend/handover/handover-runtime.mjs'

startHandoverServer().catch((error) => {
  console.error('[handover-server] 启动失败：', error)
  process.exit(1)
})
