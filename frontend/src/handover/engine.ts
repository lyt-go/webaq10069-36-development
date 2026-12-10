/**
 * 交接核验纯领域引擎：证据归并、资格判定、撤回/再次提交状态机、待办生成。
 *
 * 本模块不依赖 Vue / localStorage / fetch，可在浏览器与 Node 中复用，
 * 也便于直接对状态机做脚本化复查。
 */
import seedJson from './seed.json'
import type {
  AccessAttempt,
  AttemptStageStatus,
  ClosureRecord,
  Dispatch,
  DispatchSelection,
  HandoverState,
  LedgerEvent,
  LicenseRecord,
  ResubmitResult,
  StageId,
  TodoItem,
} from './types'

export const HANDOVER_NO = 'HJ-0001'
export const LEAD_WS = 'WS-LEAD-0001'
export const NEW_WS = 'WS-NEW-0002'

export const STAGE_LABELS: Record<StageId, string> = {
  'workbench-open': '工作台首开',
  'album-open': '图册首开',
  'route-click': '点击沿线',
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

/** 深拷贝种子状态（每次重置/首次初始化得到独立文档）。 */
export function createSeedState(): HandoverState {
  return JSON.parse(JSON.stringify(seedJson)) as HandoverState
}

export function cloneState(state: HandoverState): HandoverState {
  return JSON.parse(JSON.stringify(state)) as HandoverState
}

export function findRelease(state: HandoverState, releaseId: string) {
  return state.releases.find((item) => item.releaseId === releaseId)
}

export function findLicense(state: HandoverState, licenseId?: string | null): LicenseRecord | undefined {
  if (!licenseId) return undefined
  return state.licenses.find((item) => item.licenseId === licenseId)
}

/** 按发布与阶段推断应适用的许可（工作台阶段→工作台许可；图册/沿线→图册许可）。 */
export function inferLicense(
  state: HandoverState,
  releaseId: string | undefined,
  stage: string | undefined,
  licenseId?: string | null,
): LicenseRecord | undefined {
  const direct = findLicense(state, licenseId)
  if (direct) return direct
  if (!releaseId || !stage) return undefined
  const scope = stage === 'workbench-open' ? 'workbench' : 'album'
  return state.licenses.find((item) => item.releaseId === releaseId && item.scope === scope)
}

export function workstationHasSignal(state: HandoverState, license: LicenseRecord | undefined, wsId?: string): boolean {
  if (!license || !wsId) return false
  return license.signals.some((signal) => signal.workstationId === wsId)
}

// ===== 事件归并与访问尝试投影 =====

function eventTime(event: LedgerEvent): number {
  const t = Date.parse(String(event.at ?? ''))
  return Number.isFinite(t) ? t : 0
}

/** 用发布登记的期望构建标记核验一条到达事件（派生核验结论，不改写事件原始字段）。 */
function enrichArrivalTagVerification(next: HandoverState): void {
  for (const event of next.events) {
    if (event.type !== 'script-arrived') continue
    const release = next.releases.find((item) => item.releaseId === event.releaseId)
    const expected = release && event.stage ? release.stages[event.stage as StageId]?.expectBuildTag : undefined
    if (!expected) continue
    if (typeof event.buildTag === 'string') {
      event.tagMatch = event.buildTag === expected || event.buildTag.includes(expected) || expected.includes(event.buildTag)
    } else if (event.tagMatch === undefined) {
      // 脚本真实到达但未自盖章、且无法与锁构建标记对应：资格核验不通过。
      event.tagMatch = false
    }
  }
}

/** 把外部（发布页探针 / 主动复查）事件按 id 去重并入台账，保持只追加。 */
export function mergeEvents(state: HandoverState, incoming: LedgerEvent[]): HandoverState {
  const next = cloneState(state)
  const known = new Set(next.events.map((event) => event.id))
  for (const event of incoming) {
    if (!event || !event.id || known.has(event.id)) continue
    next.events.push(event)
    known.add(event.id)
  }
  enrichArrivalTagVerification(next)
  return next
}

/**
 * 把事件流投影成“阶段访问”列表：
 * 每个 access-started 是一次真实请求的根；到达/中断按 attemptId 串联，
 * 缺少 attemptId 时按 阶段+发布+工作位+派发 就近归并。
 */
export function selectStageAccesses(events: LedgerEvent[]): AccessAttempt[] {
  const starts = events
    .filter((event) => event.type === 'access-started')
    .sort((a, b) => eventTime(a) - eventTime(b))

  const accesses: AccessAttempt[] = starts.map((start) => {
    const attemptId = String(start.attemptId || start.id)
    const stage = String(start.stage ?? 'unknown') as StageId
    return {
      attemptId,
      handoverNo: start.handoverNo,
      releaseId: start.releaseId,
      workstationId: start.workstationId,
      dispatchId: start.dispatchId ?? null,
      licenseId: start.licenseId ?? null,
      source: String(start.source ?? 'unknown'),
      startAt: String(start.at),
      stages: [
        {
          stage,
          attemptId,
          startAt: String(start.at),
          state: 'pending',
          source: String(start.source ?? 'unknown'),
          workstationId: start.workstationId,
          dispatchId: start.dispatchId ?? null,
          licenseId: start.licenseId ?? null,
          url: typeof start.url === 'string' ? start.url : undefined,
          arrivalEventIds: [start.id],
        },
      ],
    } as AccessAttempt
  })

  const byAttempt = new Map<string, AccessAttempt>()
  for (const access of accesses) byAttempt.set(access.attemptId, access)

  const terminalEvents = events
    .filter((event) => event.type === 'script-arrived' || event.type === 'request-interrupted')
    .sort((a, b) => eventTime(a) - eventTime(b))

  for (const event of terminalEvents) {
    const stage = String(event.stage ?? '')
    let access = event.attemptId ? byAttempt.get(String(event.attemptId)) : undefined
    let stageStatus: AttemptStageStatus | undefined
    if (access) {
      stageStatus = access.stages.find((item) => item.stage === stage) ?? access.stages[0]
    } else {
      // 就近归并：同阶段/发布/工作位/派发下最近的待决访问。
      const candidates = accesses
        .filter((item) => {
          const st = item.stages.find((s) => s.stage === stage)
          return (
            st &&
            st.state === 'pending' &&
            (!event.releaseId || item.releaseId === event.releaseId) &&
            (!event.workstationId || item.workstationId === event.workstationId) &&
            (event.dispatchId == null || item.dispatchId === event.dispatchId || item.dispatchId == null)
          )
        })
        .sort((a, b) => Date.parse(b.stages[0].startAt) - Date.parse(a.stages[0].startAt))
      access = candidates[0]
      if (access) stageStatus = access.stages.find((item) => item.stage === stage)
    }

    if (!access || !stageStatus) {
      // 没有对应 start 的到达/中断（例如外部直接补录）：合成一条访问，保证证据可见。
      const attemptId = String(event.attemptId || event.id)
      const synthetic: AccessAttempt = {
        attemptId,
        handoverNo: event.handoverNo,
        releaseId: event.releaseId,
        workstationId: event.workstationId,
        dispatchId: event.dispatchId ?? null,
        licenseId: event.licenseId ?? null,
        source: String(event.source ?? 'api-ingest'),
        startAt: String(event.at),
        stages: [
          {
            stage: stage as StageId,
            attemptId,
            startAt: String(event.at),
            state: event.type === 'script-arrived' ? 'completed' : 'interrupted',
            source: String(event.source ?? 'api-ingest'),
            workstationId: event.workstationId,
            dispatchId: event.dispatchId ?? null,
            licenseId: event.licenseId ?? null,
            url: typeof event.url === 'string' ? event.url : undefined,
            status: typeof event.status === 'number' ? event.status : undefined,
            bytes: typeof event.bytes === 'number' ? event.bytes : undefined,
            sha256: typeof event.sha256 === 'string' ? event.sha256 : undefined,
            buildTag: typeof event.buildTag === 'string' ? event.buildTag : null,
            tagMatch: typeof event.tagMatch === 'boolean' ? event.tagMatch : undefined,
            durationMs: typeof event.durationMs === 'number' ? event.durationMs : undefined,
            reason: typeof event.reason === 'string' ? event.reason : undefined,
            arrivalEventIds: [event.id],
            settledAt: String(event.at),
          },
        ],
      }
      accesses.push(synthetic)
      byAttempt.set(attemptId, synthetic)
      continue
    }

    stageStatus.arrivalEventIds.push(event.id)
    stageStatus.settledAt = String(event.at)
    stageStatus.url = typeof event.url === 'string' ? event.url : stageStatus.url
    stageStatus.status = typeof event.status === 'number' ? event.status : stageStatus.status
    stageStatus.bytes = typeof event.bytes === 'number' ? event.bytes : stageStatus.bytes
    stageStatus.sha256 = typeof event.sha256 === 'string' ? event.sha256 : stageStatus.sha256
    if (typeof event.buildTag === 'string') stageStatus.buildTag = event.buildTag
    if (typeof event.tagMatch === 'boolean') stageStatus.tagMatch = event.tagMatch
    if (typeof event.durationMs === 'number') stageStatus.durationMs = event.durationMs
    stageStatus.source = String(event.source ?? stageStatus.source ?? 'unknown')
    if (event.type === 'script-arrived') {
      stageStatus.state = 'completed'
    } else {
      stageStatus.state = 'interrupted'
      stageStatus.reason = typeof event.reason === 'string' ? event.reason : '请求中断'
    }
  }

  return accesses.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
}

/** 取某次派发资格下、指定工作位的每阶段最佳访问（优先带 dispatchId 的真实页面/复查事件）。 */
export function evaluateCoverage(
  state: HandoverState,
  dispatch: Dispatch,
  wsId: string,
  accesses: AccessAttempt[] = selectStageAccesses(state.events),
): { perStage: Partial<Record<StageId, AttemptStageStatus>>; verifiedCount: number; allVerified: boolean; pendingStages: StageId[] } {
  const perStage: Partial<Record<StageId, AttemptStageStatus>> = {}
  for (const stage of dispatch.eligibility.requiredStages) {
    const candidates: AttemptStageStatus[] = []
    for (const access of accesses) {
      for (const item of access.stages) {
        if (item.stage !== stage) continue
        if (access.releaseId !== dispatch.selection.releaseId) continue
        if (item.workstationId !== wsId) continue
        candidates.push(item)
      }
    }
    if (!candidates.length) continue
    candidates.sort((a, b) => {
      const da = a.dispatchId === dispatch.id ? 1 : 0
      const db = b.dispatchId === dispatch.id ? 1 : 0
      if (da !== db) return db - da
      return Date.parse(b.startAt) - Date.parse(a.startAt)
    })
    perStage[stage] = candidates[0]
  }
  const pendingStages: StageId[] = []
  let verifiedCount = 0
  for (const stage of dispatch.eligibility.requiredStages) {
    const item = perStage[stage]
    if (item && item.state === 'completed' && item.status !== 0 && item.tagMatch !== false) {
      verifiedCount += 1
    } else {
      pendingStages.push(stage)
    }
  }
  return {
    perStage,
    verifiedCount,
    allVerified: verifiedCount === dispatch.eligibility.requiredStages.length,
    pendingStages,
  }
}

// ===== 待办 reconcile：新工作位无旧许可信号访问旧发布 → 拦截待办 =====

export function reconcileTodos(state: HandoverState): HandoverState {
  const next = cloneState(state)
  const accesses = selectStageAccesses(next.events)
  let changed = false

  for (const access of accesses) {
    const stage = access.stages[0]
    if (!stage || !access.releaseId) continue
    const release = findRelease(next, access.releaseId)
    if (!release || release.kind !== 'old') continue

    const license = inferLicense(next, access.releaseId, stage.stage, access.licenseId)
    const wsId = stage.workstationId || access.workstationId || ''
    const signalOk = workstationHasSignal(next, license, wsId)
    if (signalOk) continue // 原接班工位持有旧许可信号，走原访问办结/待办流程

    const dedupeKey = `TODO-BLOCK-${license?.licenseId ?? access.releaseId}-${wsId || 'UNKNOWN'}`
    if (next.todos.some((todo) => todo.dedupeKey === dedupeKey)) continue

    const withdrawn = license?.status === '已撤回'
    const todo: TodoItem = {
      id: dedupeKey,
      dedupeKey,
      handoverNo: next.handover.handoverNo,
      kind: 'new-workstation-blocked',
      title: '新工作位开启同名旧图册被拒：不能按撤回的旧许可办理',
      detail:
        `工作位 ${wsId || '未知'} 从未接收旧许可信号（${license?.name ?? '旧发布许可'}），` +
        `却尝试开启交接号 ${next.handover.handoverNo} 下的同名旧图册（${release.label}，阶段：${STAGE_LABELS[stage.stage] ?? stage.stage}，` +
        `脚本 ${stage.url ?? release.stages[stage.stage as StageId]?.script ?? '—'}）。` +
        (withdrawn ? '旧许可对应的在途派发已撤回。' : '旧许可当前不可用于该工作位。') +
        '本次访问只登记真实到达证据，不按旧许可办理，须由该新工作位自行打开新版图册取证。',
      status: '待处理',
      createdAt: nowIso(),
      workstationId: wsId,
      releaseId: access.releaseId,
      dispatchId: stage.dispatchId ?? undefined,
      attemptIds: [access.attemptId],
      evidenceRefs: stage.arrivalEventIds,
      facts: {
        stage: stage.stage,
        state: stage.state,
        url: stage.url,
        licenseId: license?.licenseId ?? null,
        licenseStatus: license?.status ?? null,
        signalReceived: false,
      },
    }
    next.todos.push(todo)
    next.events.push({
      id: uid('EVT'),
      type: 'todo-created',
      at: nowIso(),
      handoverNo: next.handover.handoverNo,
      workstationId: wsId,
      releaseId: access.releaseId,
      dispatchId: stage.dispatchId ?? null,
      todoId: todo.id,
      message: todo.title,
    } as LedgerEvent)
    changed = true
  }

  // 刷新“原访问已开始但不能办结”待办上的真实结局投影（不改原始事件）。
  for (const todo of next.todos) {
    if (todo.kind !== 'original-started-uncloseable' || !todo.dispatchId) continue
    const dispatch = next.dispatches.find((item) => item.id === todo.dispatchId)
    if (!dispatch) continue
    const coverage = evaluateCoverage(next, dispatch, dispatch.selection.workstationId, accesses)
    const facts = { ...(todo.facts ?? {}) }
    const outcome = dispatch.eligibility.requiredStages.map((stage) => {
      const item = coverage.perStage[stage]
      return { stage, state: item?.state ?? 'not-started', buildTag: item?.buildTag ?? null }
    })
    facts.latestOutcome = outcome
    facts.checkedAt = nowIso()
    const same = JSON.stringify(facts) === JSON.stringify(todo.facts ?? {})
    if (!same) {
      todo.facts = facts
      todo.lastCheckedAt = nowIso()
      changed = true
    }
  }

  return changed ? next : state
}

// ===== 动作 =====

export interface DispatchFromEntryInput {
  entryNo: string
  workstationId: string
  dispatchedBy?: string
}

export function dispatchFromEntry(state: HandoverState, input: DispatchFromEntryInput): { state: HandoverState; dispatch?: Dispatch; result: ResubmitResult } {
  const entry = state.entryRecords.find((item) => item.entryNo === input.entryNo)
  if (!entry) {
    return { state, result: { ok: false, kind: 'rejected', message: `入口清单中没有 ${input.entryNo} 对应的交接入口` } }
  }
  const next = cloneState(state)
  const selection: DispatchSelection = { ...entry.selection, workstationId: input.workstationId }
  const id = uid('DSP')
  const dispatch: Dispatch = {
    id,
    handoverNo: next.handover.handoverNo,
    entryNo: entry.entryNo,
    entryRowId: entry.rowId,
    title: `入口清单 ${entry.entryNo} 派发的同一次真实复查`,
    selection,
    status: '派发中',
    createdAt: nowIso(),
    dispatchedBy: input.dispatchedBy ?? next.handover.handler,
    eligibility: {
      requireRealRelease: true,
      requireMatchingBuildTag: true,
      requireOwnWorkstation: true,
      requiredStages: [...selection.stages],
    },
  }
  next.dispatches.push(dispatch)
  next.events.push({
    id: uid('EVT'),
    type: 'dispatch-created',
    at: dispatch.createdAt,
    handoverNo: dispatch.handoverNo,
    dispatchId: dispatch.id,
    entryNo: entry.entryNo,
    workstationId: input.workstationId,
    source: 'entry-list',
    message: `入口清单 ${entry.entryNo} 派发同一次真实复查（${findRelease(next, selection.releaseId)?.label ?? selection.releaseId}）`,
  } as LedgerEvent)
  return {
    state: next,
    dispatch,
    result: { ok: true, kind: 'in-progress', covered: 0, required: selection.stages.length, pendingStages: [...selection.stages], message: `已从入口清单 ${entry.entryNo} 派发复查 ${id}，等待三阶段真实脚本证据` },
  }
}

export function withdrawDispatch(state: HandoverState, dispatchId: string, reason = '维护人更换依赖后撤回旧许可的在途派发'): { state: HandoverState; result: ResubmitResult } {
  const dispatch = state.dispatches.find((item) => item.id === dispatchId)
  if (!dispatch) return { state, result: { ok: false, kind: 'rejected', message: `没有找到派发 ${dispatchId}` } }
  if (dispatch.status === '已撤回') {
    return { state, result: { ok: false, kind: 'rejected', message: `派发 ${dispatchId} 已经是撤回状态` } }
  }
  const next = cloneState(state)
  const target = next.dispatches.find((item) => item.id === dispatchId)!
  target.status = '已撤回'
  target.withdrawnAt = nowIso()
  target.withdrawReason = reason

  for (const licenseId of target.selection.licenseIds) {
    const license = next.licenses.find((item) => item.licenseId === licenseId)
    if (license && license.status === '已领取') {
      license.status = '已撤回'
      license.withdrawnAt = target.withdrawnAt
      license.withdrawDispatchId = target.id
      next.events.push({
        id: uid('EVT'),
        type: 'license-withdrawn',
        at: target.withdrawnAt,
        handoverNo: target.handoverNo,
        dispatchId: target.id,
        licenseId: license.licenseId,
        releaseId: license.releaseId,
        message: `${license.name} 随在途派发 ${target.id} 撤回`,
      } as LedgerEvent)
    }
  }
  next.events.push({
    id: uid('EVT'),
    type: 'dispatch-withdrawn',
    at: target.withdrawnAt,
    handoverNo: target.handoverNo,
    dispatchId: target.id,
    workstationId: target.selection.workstationId,
    reason,
    message: `派发 ${target.id} 已撤回：${reason}`,
  } as LedgerEvent)
  return {
    state: next,
    result: { ok: true, kind: 'in-progress', covered: 0, required: target.eligibility.requiredStages.length, pendingStages: [], message: `派发 ${target.id} 已撤回，关联旧许可已标记撤回；原始访问证据保留` },
  }
}

export function receiveLicenseSignal(state: HandoverState, licenseId: string, wsId: string): { state: HandoverState; result: ResubmitResult } {
  const license = state.licenses.find((item) => item.licenseId === licenseId)
  if (!license) return { state, result: { ok: false, kind: 'rejected', message: `没有找到许可 ${licenseId}` } }
  const next = cloneState(state)
  const target = next.licenses.find((item) => item.licenseId === licenseId)!
  if (target.signals.some((signal) => signal.workstationId === wsId)) {
    return { state, result: { ok: true, kind: 'in-progress', covered: 0, required: 0, pendingStages: [], message: `工作位 ${wsId} 已接收过 ${target.name} 信号` } }
  }
  target.signals.push({ workstationId: wsId, epoch: `SIG-${Date.now().toString(36).toUpperCase()}`, receivedAt: nowIso(), source: '交接台领取' })
  next.events.push({
    id: uid('EVT'),
    type: 'license-signal-received',
    at: nowIso(),
    handoverNo: target.handoverNo,
    licenseId: target.licenseId,
    releaseId: target.releaseId,
    workstationId: wsId,
    message: `工作位 ${wsId} 接收 ${target.name} 许可信号`,
  } as LedgerEvent)
  return { state: next, result: { ok: true, kind: 'in-progress', covered: 0, required: 0, pendingStages: [], message: `已为工作位 ${wsId} 接收 ${target.name} 信号` } }
}

export function resolveTodo(state: HandoverState, todoId: string): HandoverState {
  const next = cloneState(state)
  const todo = next.todos.find((item) => item.id === todoId || item.dedupeKey === todoId)
  if (todo && todo.status === '待处理') {
    todo.status = '已处理'
    todo.lastCheckedAt = nowIso()
    next.events.push({
      id: uid('EVT'),
      type: 'todo-resolved',
      at: nowIso(),
      handoverNo: todo.handoverNo,
      todoId: todo.id,
      message: `待办 ${todo.title} 已标记处理`,
    } as LedgerEvent)
  }
  return next
}

/**
 * 经办人保持原选择再次提交办理。
 * 核心裁决：
 *  - 派发仍在途：资格内三阶段真实证据齐备 → 办结派发；否则报告在途进度。
 *  - 派发已撤回：只核对“已经真实开始的原访问”。
 *      · 最近一次原页面访问已完成核验、且开始于撤回之前、工作位持有旧许可信号
 *        → 允许用旧许可结束该原访问（新增办结记录，绝不改写原始证据）；
 *      · 仍在请求中 / 中断 / 撤回后才开始 / 无信号 → 生成或刷新
 *        「原访问确已开始但不能办结」待办。
 *  - 没有任何真实开始证据 → 拒绝办理。
 */
export function resubmitDispatch(state: HandoverState, dispatchId: string, wsId?: string, at: string = nowIso()): { state: HandoverState; result: ResubmitResult } {
  const dispatch = state.dispatches.find((item) => item.id === dispatchId)
  if (!dispatch) return { state, result: { ok: false, kind: 'rejected', message: `没有找到派发 ${dispatchId}` } }

  const next = cloneState(state)
  const target = next.dispatches.find((item) => item.id === dispatchId)!
  const actorWs = wsId ?? target.selection.workstationId
  const accesses = selectStageAccesses(next.events)
  const coverage = evaluateCoverage(next, target, target.selection.workstationId, accesses)

  if (target.status === '已完成') {
    return { state, result: { ok: true, kind: 'completed-closed', message: `派发 ${target.id} 已办结：${target.verdict ?? '三阶段证据齐备'}` } }
  }

  if (target.status === '派发中') {
    if (coverage.allVerified) {
      target.status = '已完成'
      target.completedAt = at
      target.verdict = '工作台首开/图册首开/点击沿线三阶段脚本均从对应真实发布实际到达，构建标记与各自锁文件一致，且证据属于该派发工作位'
      const closure: ClosureRecord = {
        id: uid('CLS'),
        handoverNo: target.handoverNo,
        dispatchId: target.id,
        kind: 'dispatch-passed',
        message: `入口派发 ${target.id} 凭符合资格的真实证据办结`,
        createdAt: at,
        workstationId: target.selection.workstationId,
        releaseId: target.selection.releaseId,
        evidenceRefs: target.eligibility.requiredStages.flatMap((stage) => coverage.perStage[stage]?.arrivalEventIds ?? []),
      }
      next.closures.push(closure)
      next.events.push({ id: uid('EVT'), type: 'dispatch-completed', at, handoverNo: target.handoverNo, dispatchId: target.id, workstationId: actorWs, message: target.verdict } as LedgerEvent)
      next.events.push({ id: uid('EVT'), type: 'closure-recorded', at, handoverNo: target.handoverNo, dispatchId: target.id, closureId: closure.id, message: closure.message } as LedgerEvent)
      return {
        state: reconcileTodos(next),
        result: { ok: true, kind: 'completed-closed', closure, covered: 3, required: 3, message: `复查办结：${STAGE_LABELS['workbench-open']}、${STAGE_LABELS['album-open']}、${STAGE_LABELS['route-click']} 三阶段脚本均已真实到达并核验一致。` },
      }
    }
    next.events.push({
      id: uid('EVT'),
      type: 'resubmit-evaluated',
      at,
      handoverNo: target.handoverNo,
      dispatchId: target.id,
      workstationId: actorWs,
      verdict: 'in-progress',
      covered: coverage.verifiedCount,
      pendingStages: coverage.pendingStages,
      message: `再次提交：派发仍在途，已核验 ${coverage.verifiedCount}/${target.eligibility.requiredStages.length} 阶段`,
    } as LedgerEvent)
    return {
      state: next,
      result: {
        ok: true,
        kind: 'in-progress',
        covered: coverage.verifiedCount,
        required: target.eligibility.requiredStages.length,
        pendingStages: coverage.pendingStages,
        message: `派发 ${target.id} 仍在进行：已到达 ${coverage.verifiedCount} 个阶段，尚缺 ${coverage.pendingStages.map((s) => STAGE_LABELS[s]).join('、')} 的真实脚本响应。`,
      },
    }
  }

  // ===== 已撤回派发：核对真实开始的原访问能否用旧许可结束 =====
  const pageAccesses = accesses
    .filter((access) => access.source === 'release-page')
    .filter((access) => access.handoverNo === target.handoverNo)
    .filter((access) => access.releaseId === target.selection.releaseId)
    .filter((access) => access.workstationId === target.selection.workstationId)
    .flatMap((access) => access.stages)
    .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))

  if (pageAccesses.length === 0) {
    next.events.push({ id: uid('EVT'), type: 'resubmit-evaluated', at, handoverNo: target.handoverNo, dispatchId: target.id, workstationId: actorWs, verdict: 'rejected-no-start', message: '再次提交：未核验到符合该次派发资格的真实开始访问' } as LedgerEvent)
    return { state: next, result: { ok: false, kind: 'rejected', message: '入口清单只凭符合该次派发资格的证据办理：尚未核验到原工作位从该发布真实发出的脚本请求，不能办理。' } }
  }

  const primary = pageAccesses[0] // 最近一次真实页面阶段访问（通常是在途的点击沿线请求）
  const withdrawnAt = target.withdrawnAt ? Date.parse(target.withdrawnAt) : Number.NaN
  const license = inferLicense(next, target.selection.releaseId, primary.stage, primary.licenseId)
  const signalOk = workstationHasSignal(next, license, target.selection.workstationId)
  const startedBeforeWithdraw = !Number.isFinite(withdrawnAt) || Date.parse(primary.startAt) <= withdrawnAt

  const canCloseOldLicense =
    primary.state === 'completed' &&
    primary.tagMatch !== false &&
    primary.status !== 0 &&
    startedBeforeWithdraw &&
    signalOk

  if (canCloseOldLicense) {
    const siblingRefs = pageAccesses.flatMap((item) => item.arrivalEventIds)
    const closure: ClosureRecord = {
      id: uid('CLS'),
      handoverNo: target.handoverNo,
      dispatchId: target.id,
      kind: 'original-access-old-license',
      message: '已经真实开始的原访问在撤回前发出请求，旧发布脚本实际到达且构建标记一致，凭已领取的旧许可结束；撤回派发记录与原始证据均保留。',
      createdAt: at,
      workstationId: target.selection.workstationId,
      releaseId: target.selection.releaseId,
      evidenceRefs: Array.from(new Set([...primary.arrivalEventIds, ...siblingRefs])),
      note: `原访问阶段：${STAGE_LABELS[primary.stage]}；开始于 ${primary.startAt}；撤回于 ${target.withdrawnAt}`,
    }
    next.closures.push(closure)
    next.events.push({ id: uid('EVT'), type: 'closure-recorded', at, handoverNo: target.handoverNo, dispatchId: target.id, closureId: closure.id, verdict: 'closed-under-old-license', message: closure.message } as LedgerEvent)
    next.events.push({ id: uid('EVT'), type: 'resubmit-evaluated', at, handoverNo: target.handoverNo, dispatchId: target.id, workstationId: actorWs, verdict: 'closed-old-license', primaryStage: primary.stage } as LedgerEvent)
    return {
      state: reconcileTodos(next),
      result: { ok: true, kind: 'completed-closed', closure, covered: 3, required: 3, message: `核对结论：原访问（${STAGE_LABELS[primary.stage]}）确已在撤回前真实开始，且旧发布脚本已实际到达、标记一致，可凭已领取的旧许可办结。原始事件未被覆盖。` },
    }
  }

  // 不能办结：在待办中留下“原访问确已开始但不能办结”的事实（同派发去重，重复提交只刷新核对时间与结局投影）。
  const dedupeKey = `TODO-${target.id}-ORIGINAL`
  let todo = next.todos.find((item) => item.dedupeKey === dedupeKey)
  const startedStages = pageAccesses.map((item) => STAGE_LABELS[item.stage])
  const pendingStages = pageAccesses.filter((item) => item.state === 'pending').map((item) => STAGE_LABELS[item.stage])
  const interruptedStages = pageAccesses.filter((item) => item.state === 'interrupted').map((item) => STAGE_LABELS[item.stage])
  const completedStages = pageAccesses.filter((item) => item.state === 'completed').map((item) => STAGE_LABELS[item.stage])

  let reason: string
  if (primary.state === 'pending') {
    reason = `最近的${STAGE_LABELS[primary.stage]}请求已发出但响应尚未返回`
  } else if (primary.state === 'interrupted') {
    reason = `最近的${STAGE_LABELS[primary.stage]}请求已中断：${primary.reason ?? '未知原因'}`
  } else if (!startedBeforeWithdraw) {
    reason = '原访问开始时间晚于派发撤回时间'
  } else if (!signalOk) {
    reason = '该工作位没有对应旧许可信号'
  } else if (primary.tagMatch === false) {
    reason = '到达脚本的构建标记与旧锁发布不一致'
  } else {
    reason = '完成证据不满足该次派发资格'
  }

  const detail =
    `交接号 ${target.handoverNo} 的派发 ${target.id}（${target.title}）已撤回（${target.withdrawnAt ?? '时间未记录'}）。` +
    `已从真实发布台账核验到原工作位 ${target.selection.workstationId} 确实打开原已领旧发布并发出脚本请求：` +
    `已开始阶段 ${Array.from(new Set(startedStages)).join('、') || '—'}；` +
    `已完成 ${Array.from(new Set(completedStages)).join('、') || '无'}；在途 ${Array.from(new Set(pendingStages)).join('、') || '无'}；` +
    `中断 ${Array.from(new Set(interruptedStages)).join('、') || '无'}。` +
    `本次再次提交的核对结论：${reason}，不能用已撤回的旧许可办结。该事实必须留在待办，且只能追加真实结果，不得用新版结果覆盖原记录。`

  const facts: TodoItem['facts'] = {
    dispatchId: target.id,
    withdrawnAt: target.withdrawnAt ?? null,
    workstationId: target.selection.workstationId,
    releaseId: target.selection.releaseId,
    primaryStage: primary.stage,
    primaryState: primary.state,
    primaryStartAt: primary.startAt,
    primarySettledAt: primary.settledAt ?? null,
    startedStages: Array.from(new Set(pageAccesses.map((item) => item.stage))),
    stageOutcomes: pageAccesses.map((item) => ({ stage: item.stage, state: item.state, buildTag: item.buildTag ?? null, url: item.url ?? null })),
    reason,
  }

  if (!todo) {
    todo = {
      id: dedupeKey,
      dedupeKey,
      handoverNo: target.handoverNo,
      kind: 'original-started-uncloseable',
      title: '原访问确已开始但不能办结',
      detail,
      status: '待处理',
      createdAt: at,
      lastCheckedAt: at,
      dispatchId: target.id,
      workstationId: target.selection.workstationId,
      releaseId: target.selection.releaseId,
      attemptIds: Array.from(new Set(pageAccesses.map((item) => item.attemptId))),
      evidenceRefs: Array.from(new Set(pageAccesses.flatMap((item) => item.arrivalEventIds))),
      facts,
    }
    next.todos.push(todo)
    next.events.push({ id: uid('EVT'), type: 'todo-created', at, handoverNo: target.handoverNo, dispatchId: target.id, todoId: todo.id, message: todo.title } as LedgerEvent)
  } else {
    todo.detail = detail
    todo.lastCheckedAt = at
    todo.facts = facts
    todo.evidenceRefs = Array.from(new Set([...(todo.evidenceRefs ?? []), ...pageAccesses.flatMap((item) => item.arrivalEventIds)]))
  }

  next.events.push({ id: uid('EVT'), type: 'resubmit-evaluated', at, handoverNo: target.handoverNo, dispatchId: target.id, workstationId: actorWs, verdict: 'todo-uncloseable', todoId: todo.id, reason } as LedgerEvent)

  return {
    state: reconcileTodos(next),
    result: { ok: false, kind: 'todo-uncloseable', todo, message: `已按原选择再次提交核对：原访问确已开始，但${reason}，不能按撤回的旧许可办结；待办已登记「原访问确已开始但不能办结」。` },
  }
}

/** 记录一次主动三阶段复查产生的事件并做待办 reconcile。 */
export function applyEvidenceEvents(state: HandoverState, events: LedgerEvent[]): HandoverState {
  return reconcileTodos(mergeEvents(state, events))
}
