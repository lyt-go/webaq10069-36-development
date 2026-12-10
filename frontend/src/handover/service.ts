/**
 * 交接核验数据服务：
 *  - 优先走同源交接 API（Vite dev/preview 插件或 backend/handover-server 提供），
 *    台账文档持久化在 backend/runtime/handover-doc.json，多个浏览器工作位共享同一份撤回/派发状态；
 *  - API 不可用（例如用纯静态服务器托管 dist）时回退到浏览器 localStorage，
 *    同一工作位内的发布页 reporter 事件仍可通过独立事件键合并。
 * 业务规则全部在 engine.ts，本服务只负责装载、合并与落盘。
 */
import {
  applyEvidenceEvents,
  createSeedState,
  mergeEvents,
  reconcileTodos,
  resolveTodo as engineResolveTodo,
} from './engine'
import type { HandoverState, LedgerEvent } from './types'

const STATE_KEY = 'chunk-station:handover-state-v1'
const INGEST_KEY = 'chunk-station:handover-ingest-v1'
const API_BASE = '/api/handover'
const PING_TIMEOUT_MS = 1500

export type BackendMode = 'unknown' | 'remote' | 'local'

interface DocResponse {
  state?: HandoverState | null
  events?: LedgerEvent[]
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 配额或隐私模式下忽略 */
  }
}

class HandoverService {
  mode: BackendMode = 'unknown'
  private state: HandoverState = createSeedState()
  private bootPromise: Promise<HandoverState> | null = null

  getState(): HandoverState {
    return this.state
  }

  async detectMode(): Promise<BackendMode> {
    if (this.mode !== 'unknown') return this.mode
    try {
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), PING_TIMEOUT_MS)
      const response = await fetch(`${API_BASE}/ping`, { signal: controller.signal })
      window.clearTimeout(timer)
      this.mode = response.ok ? 'remote' : 'local'
    } catch {
      this.mode = 'local'
    }
    return this.mode
  }

  private readLocalState(): HandoverState {
    const stored = readLocalJson<HandoverState | null>(STATE_KEY, null)
    if (stored && stored.version === 1 && Array.isArray(stored.dispatches)) return stored
    return createSeedState()
  }

  private readIngestEvents(): LedgerEvent[] {
    const events = readLocalJson<LedgerEvent[]>(INGEST_KEY, [])
    return Array.isArray(events) ? events : []
  }

  private async fetchDoc(): Promise<DocResponse | null> {
    try {
      const response = await fetch(`${API_BASE}/doc`, { cache: 'no-store' })
      if (!response.ok) return null
      return (await response.json()) as DocResponse
    } catch {
      return null
    }
  }

  private async pushState(state: HandoverState): Promise<void> {
    writeLocalJson(STATE_KEY, state)
    if (this.mode !== 'remote') return
    try {
      await fetch(`${API_BASE}/state`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      })
    } catch {
      // 远端写入失败时本地副本仍可用；下次 poll 会尝试重新同步。
    }
  }

  /** 首次装载：远端共享文档优先，合并发布页直接写入的 ingest 事件。 */
  async bootstrap(force = false): Promise<HandoverState> {
    if (this.bootPromise && !force) return this.bootPromise
    this.bootPromise = (async () => {
      const mode = await this.detectMode()
      let state: HandoverState
      const extraEvents: LedgerEvent[] = []

      if (mode === 'remote') {
        const doc = await this.fetchDoc()
        if (doc?.state && doc.state.version === 1) {
          state = doc.state
        } else {
          state = this.readLocalState()
        }
        if (Array.isArray(doc?.events)) extraEvents.push(...doc.events)
      } else {
        state = this.readLocalState()
      }
      extraEvents.push(...this.readIngestEvents())

      state = mergeEvents(state, extraEvents)
      state = reconcileTodos(state)
      this.state = state
      await this.pushState(state)
      return state
    })()
    return this.bootPromise
  }

  /** 轮询同步：拉取其它工作位/标签页追加的真实事件并重新投影待办。 */
  async poll(): Promise<HandoverState> {
    await this.bootstrap()
    const mode = await this.detectMode()
    let base = this.state
    const incoming: LedgerEvent[] = [...this.readIngestEvents()]

    if (mode === 'remote') {
      const doc = await this.fetchDoc()
      if (doc?.state && doc.state.version === 1) {
        // 共享文档为权威基线（撤回/派发状态可能由另一工作位写入）。
        base = doc.state
      }
      if (Array.isArray(doc?.events)) incoming.push(...doc.events)
    } else {
      base = this.readLocalState()
    }

    const merged = reconcileTodos(mergeEvents(base, incoming))
    const signature = JSON.stringify(merged.events.length) + '|' + merged.todos.length + '|' + merged.dispatches.map((d) => d.status).join(',')
    const previousSignature = JSON.stringify(this.state.events.length) + '|' + this.state.todos.length + '|' + this.state.dispatches.map((d) => d.status).join(',')
    this.state = merged
    if (signature !== previousSignature || mode === 'remote') {
      await this.pushState(merged)
    } else {
      writeLocalJson(STATE_KEY, merged)
    }
    return merged
  }

  /** 以引擎动作产生新状态并落盘。 */
  async commit(next: HandoverState): Promise<HandoverState> {
    const reconciled = reconcileTodos(next)
    this.state = reconciled
    await this.pushState(reconciled)
    return reconciled
  }

  /** 并入一批证据事件（探针或发布页）。 */
  async recordEvents(events: LedgerEvent[]): Promise<HandoverState> {
    await this.bootstrap()
    return this.commit(applyEvidenceEvents(this.state, events))
  }

  async resolveTodo(todoId: string): Promise<HandoverState> {
    await this.bootstrap()
    return this.commit(engineResolveTodo(this.state, todoId))
  }

  /** 清空交接台账，回到标准场景种子（测试与演示重置用）。 */
  async reset(): Promise<HandoverState> {
    try {
      window.localStorage.removeItem(STATE_KEY)
      window.localStorage.removeItem(INGEST_KEY)
    } catch {
      /* ignore */
    }
    this.bootPromise = null
    if (this.mode === 'remote') {
      try {
        await fetch(`${API_BASE}/reset`, { method: 'POST' })
      } catch {
        /* ignore */
      }
    }
    this.state = createSeedState()
    await this.pushState(this.state)
    return this.state
  }
}

export const handoverService = new HandoverService()
