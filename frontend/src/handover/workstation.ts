/**
 * 工作位身份：一个浏览器配置（Playwright 中即一个 BrowserContext）对应一个工作位。
 * 交接台默认以已持有旧许可信号的接班人工位进入；切换/新上下文会得到无信号的新工作位。
 */

export const WS_KEY = 'chunk-station:workstation-id'
export const CONSOLE_WS_KEY = 'chunk-station:handover-console-ws'
export const DEFAULT_CONSOLE_WS = 'WS-LEAD-0001'

export function getWorkstationId(): string {
  try {
    const chosen = window.localStorage.getItem(CONSOLE_WS_KEY)
    if (chosen) return chosen
    const persisted = window.localStorage.getItem(WS_KEY)
    if (persisted) return persisted
  } catch {
    /* localStorage 不可用时退回默认接班工位 */
  }
  return DEFAULT_CONSOLE_WS
}

/** 交接台切换工作位时同步写入，发布页探针（reporter.js）读取同一个键。 */
export function setConsoleWorkstation(workstationId: string): void {
  try {
    window.localStorage.setItem(CONSOLE_WS_KEY, workstationId)
    window.localStorage.setItem(WS_KEY, workstationId)
  } catch {
    /* ignore */
  }
}

export function createGuestWorkstationId(): string {
  return `WS-GUEST-${Math.random().toString(16).slice(2, 10).toUpperCase()}`
}
