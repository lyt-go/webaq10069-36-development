import type { HandoverFacade } from './facade'

declare global {
  interface Window {
    __HANDOVER__?: HandoverFacade
    __HO_REPORTER__?: {
      context?: Record<string, string | null>
      start: (stage: string, patch?: Record<string, unknown>) => unknown
      arrived: (stage: string, patch?: Record<string, unknown>) => unknown
      failed: (stage: string, reason?: string, patch?: Record<string, unknown>) => unknown
    }
    __RELEASE_BUILD__?: Record<string, unknown>
    __HO_PROFILE_BUILD__?: string
  }
}

export {}
