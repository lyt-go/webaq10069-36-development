/**
 * 主动真实复查探针：从交接台直接 fetch 两份发布在三个阶段实际应到达的脚本，
 * 记录 HTTP 状态、字节数、sha256 与脚本内嵌构建标记，形成不可覆盖的证据事件。
 *
 * 这是“交接台发起的同一次真实复查”的服务端视角；接班人在真实发布页里的
 * 打开/点击由 public/releases/reporter.js 另行落账，两类事件汇入同一台账。
 */
import { nowIso, uid } from './engine'
import type { LedgerEvent, ReleaseDef, StageId } from './types'

export interface StageProbeResult {
  stage: StageId
  stageLabel: string
  url: string
  ok: boolean
  status: number
  bytes: number
  sha256: string | null
  buildTag: string | null
  tagMatch: boolean
  durationMs: number
  error?: string
}

export interface ProbeContext {
  workstationId: string
  dispatchId?: string
  licenseId?: string
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string | null> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  } catch {
    return null
  }
}

function extractBuildTag(text: string, expected: string): string | null {
  const patterns = [
    /const\s+BUILD_TAG\s*=\s*['"]([A-Z0-9_\-]+)['"]/,
    /BUILD_TAG['"]?\s*[:=]\s*['"]([A-Z0-9_\-]+)['"]/,
    /__HO_PROFILE_BUILD__\s*=\s*['"]([A-Z0-9_\-]+)['"]/,
    /data-build-tag="([A-Z0-9_\-]+)"/,
  ]
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match?.[1]) return match[1]
  }
  return text.includes(expected) ? expected : null
}

export async function probeStage(
  release: ReleaseDef,
  stage: StageId,
  context: ProbeContext,
): Promise<{ events: LedgerEvent[]; result: StageProbeResult }> {
  const def = release.stages[stage]
  const attemptId = uid('ATT')
  const startedAt = nowIso()
  const common = {
    handoverNo: release.handoverNo,
    releaseId: release.releaseId,
    stage,
    workstationId: context.workstationId,
    dispatchId: context.dispatchId ?? null,
    licenseId: context.licenseId ?? null,
    attemptId,
    source: 'active-probe' as const,
    transport: 'console-fetch',
    url: def.script,
    scriptName: def.scriptName,
    role: def.role,
  }

  const startEvent: LedgerEvent = {
    id: uid('EVT'),
    type: 'access-started',
    at: startedAt,
    ...common,
    requestStartedAt: startedAt,
  }

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  try {
    const response = await fetch(def.script, { cache: 'no-store', headers: { Accept: '*/*' } })
    const buffer = await response.arrayBuffer()
    const text = new TextDecoder('utf-8').decode(buffer)
    const hash = await sha256Hex(buffer)
    const buildTag = extractBuildTag(text, def.expectBuildTag)
    const tagMatch = buildTag === def.expectBuildTag || text.includes(def.expectBuildTag)
    const durationMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)

    const arrivedEvent: LedgerEvent = {
      id: uid('EVT'),
      type: 'script-arrived',
      at: nowIso(),
      ...common,
      status: response.status,
      bytes: buffer.byteLength,
      sha256: hash ?? undefined,
      buildTag,
      tagMatch,
      durationMs,
      settledAt: nowIso(),
    }

    return {
      events: [startEvent, arrivedEvent],
      result: {
        stage,
        stageLabel: def.stageLabel,
        url: def.script,
        ok: response.ok && tagMatch,
        status: response.status,
        bytes: buffer.byteLength,
        sha256: hash,
        buildTag,
        tagMatch,
        durationMs,
      },
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    const failedEvent: LedgerEvent = {
      id: uid('EVT'),
      type: 'request-interrupted',
      at: nowIso(),
      ...common,
      reason,
      settledAt: nowIso(),
    }
    return {
      events: [startEvent, failedEvent],
      result: {
        stage,
        stageLabel: def.stageLabel,
        url: def.script,
        ok: false,
        status: 0,
        bytes: 0,
        sha256: null,
        buildTag: null,
        tagMatch: false,
        durationMs: 0,
        error: reason,
      },
    }
  }
}

/** 按三阶段顺序真实取脚本（工作台 app → 图册 desk → 沿线 profile）。 */
export async function runReleaseProbe(
  release: ReleaseDef,
  stages: StageId[],
  context: ProbeContext,
  onStage?: (result: StageProbeResult) => void,
): Promise<{ events: LedgerEvent[]; results: StageProbeResult[] }> {
  const events: LedgerEvent[] = []
  const results: StageProbeResult[] = []
  for (const stage of stages) {
    const outcome = await probeStage(release, stage, context)
    events.push(...outcome.events)
    results.push(outcome.result)
    onStage?.(outcome.result)
  }
  events.push({
    id: uid('EVT'),
    type: 'probe-run',
    at: nowIso(),
    handoverNo: release.handoverNo,
    releaseId: release.releaseId,
    workstationId: context.workstationId,
    dispatchId: context.dispatchId ?? null,
    source: 'active-probe',
    message: `主动复查完成：${results.map((r) => `${r.stageLabel}${r.ok ? '✓' : '✗'}`).join('、')}`,
  } as LedgerEvent)
  return { events, results }
}
