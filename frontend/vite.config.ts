import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
// 交接核验共享台账中间件（零依赖 Node ESM，运行期数据写入 /backend/runtime）。
// 类型由 src/env.d.ts 的 `declare module '*.mjs'` 提供宽松声明。
import { handoverApiMiddleware } from './handover/handover-runtime.mjs'

// 把交接台账 API 挂到 Vite dev / preview 的同一源上：
// 浏览器里的交接台与 /releases/** 真实发布页共用 /api/handover/*，
// 多个浏览器工作位（BrowserContext）因此共享撤回/派发状态与追加证据。
function handoverApiPlugin(): Plugin {
  const middleware = handoverApiMiddleware()
  return {
    name: 'chunk-station-handover-api',
    configureServer(server) {
      server.middlewares.use(middleware as never)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware as never)
    },
  }
}

// 各页面从本地数据服务读取记录，入口位于 src/api/local-service.ts。
export default defineConfig({
  plugins: [vue(), handoverApiPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    // 关掉自动打开页面：起服务时只打印地址，不拉起浏览器
    open: false,
    strictPort: false,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    rollupOptions: { input: { app: 'index.html', desk: 'desk.html' } },
    sourcemap: false,
  },
})
