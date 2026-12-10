/**
 * 交接核验的程序化门面：挂载到 window.__HANDOVER__，
 * 便于浏览器内自动化复查（Playwright page.evaluate）与外部核验脚本直接驱动同一套状态机。
 */
import {
  dispatchFromEntry,
  receiveLicenseSignal,
  resubmitDispatch,
  selectStageAccesses,
  withdrawDispatch,
} from './engine'
import { runReleaseProbe } from './probe'
import { handoverService } from './service'
import { createGuestWorkstationId as guestId, getWorkstationId, setConsoleWorkstation } from './workstation'
import type { HandoverState, LedgerEvent, ResubmitResult } from './types'

export interface HandoverFacade {
  version: string
  ready: Promise<HandoverState>
  getState: () => HandoverState
  getAccesses: () => ReturnType<typeof selectStageAccesses>
  currentWorkstation: () => string
  setWorkstation: (workstationId: string) => string
  newGuestWorkstation: () => string
  poll: () => Promise<HandoverState>
  reset: () => Promise<HandoverState>
  dispatchFromEntry: (entryNo?: string, workstationId?: string) => Promise<{ ok: boolean; message: string; dispatchId?: string }>
  withdraw: (dispatchId: string, reason?: string) => Promise<ResubmitResult>
  resubmit: (dispatchId: string, workstationId?: string) => Promise<ResubmitResult>
  claimLicense: (licenseId: string, workstationId?: string) => Promise<ResubmitResult>
  resolveTodo: (todoId: string) => Promise<void>
  probeDispatch: (dispatchId: string, workstationId?: string) => Promise<{ ok: boolean; results: unknown[] }>
  ingest: (events: LedgerEvent[] | LedgerEvent) => Promise<HandoverState>
}

let installed = false

export function installHandoverFacade(): HandoverFacade {
  if (installed && window.__HANDOVER__) return window.__HANDOVER__
  installed = true

  const ready = handoverService.bootstrap()

  const facade: HandoverFacade = {
    version: '1.0.0',
    ready,
    getState: () => handoverService.getState(),
    getAccesses: () => selectStageAccesses(handoverService.getState().events),
    currentWorkstation: () => getWorkstationId(),
    setWorkstation: (workstationId: string) => {
      const id = workstationId || guestId()
      setConsoleWorkstation(id)
      return id
    },
    newGuestWorkstation: () => {
      const id = guestId()
      setConsoleWorkstation(id)
      return id
    },
    poll: () => handoverService.poll(),
    reset: () => handoverService.reset(),
    dispatchFromEntry: async (entryNo = 'ENTR-HO-OLD', workstationId?: string) => {
      await ready
      const ws = workstationId ?? getWorkstationId()
      const outcome = dispatchFromEntry(handoverService.getState(), { entryNo, workstationId: ws })
      await handoverService.commit(outcome.state)
      return { ok: outcome.result.ok, message: outcome.result.message, dispatchId: outcome.dispatch?.id }
    },
    withdraw: async (dispatchId: string, reason?: string) => {
      await ready
      const outcome = withdrawDispatch(handoverService.getState(), dispatchId, reason)
      await handoverService.commit(outcome.state)
      return outcome.result
    },
    resubmit: async (dispatchId: string, workstationId?: string) => {
      await ready
      const outcome = resubmitDispatch(handoverService.getState(), dispatchId, workstationId ?? getWorkstationId())
      await handoverService.commit(outcome.state)
      return outcome.result
    },
    claimLicense: async (licenseId: string, workstationId?: string) => {
      await ready
      const outcome = receiveLicenseSignal(handoverService.getState(), licenseId, workstationId ?? getWorkstationId())
      await handoverService.commit(outcome.state)
      return outcome.result
    },
    resolveTodo: async (todoId: string) => {
      await ready
      await handoverService.resolveTodo(todoId)
    },
    probeDispatch: async (dispatchId: string, workstationId?: string) => {
      await ready
      const state = handoverService.getState()
      const dispatch = state.dispatches.find((item) => item.id === dispatchId)
      if (!dispatch) return { ok: false, results: [] }
      const release = state.releases.find((item) => item.releaseId === dispatch.selection.releaseId)
      if (!release) return { ok: false, results: [] }
      const ws = workstationId ?? dispatch.selection.workstationId
      const { events, results } = await runReleaseProbe(release, dispatch.selection.stages, {
        workstationId: ws,
        dispatchId: dispatch.id,
        licenseId: dispatch.selection.licenseIds[0],
      })
      await handoverService.recordEvents(events)
      return { ok: results.every((item) => item.ok), results }
    },
    ingest: async (events) => {
      await ready
      const list = Array.isArray(events) ? events : [events]
      return handoverService.recordEvents(list)
    },
  }

  window.__HANDOVER__ = facade
  return facade
}
