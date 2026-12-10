/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string
  readonly VITE_APP_NAME?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Vite 配置中复用的 Node 侧交接台账插件是零依赖 .mjs，不纳入前端严格类型检查。
declare module '*.mjs' {
  const plugin: () => import('vite').Plugin
  export const handoverApiPlugin: () => plugin
  export const handoverApiMiddleware: () => (req: unknown, res: unknown, next: () => void) => void
  export function startHandoverServer(port?: number): Promise<unknown>
}
