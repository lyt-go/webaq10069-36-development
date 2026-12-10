/**
 * 交接核验（依赖切换生产复查）领域类型。
 *
 * 所有证据都是只追加（append-only）的事件；状态实体（派发/许可/待办/办结）
 * 由事件与动作推导、落盘，任何重新核对都只能新增记录，不能覆盖原始结果。
 */

export type StageId = 'workbench-open' | 'album-open' | 'route-click'
export type ReleaseKind = 'old' | 'new'
export type ScopeId = 'workbench' | 'album'
export type DispatchStatus = '派发中' | '已完成' | '已撤回'
export type LicenseStatus = '已领取' | '已撤回'
export type TodoStatus = '待处理' | '已处理'
export type EvidenceSource = 'release-page' | 'active-probe' | 'api-ingest'

export type EventType =
  | 'access-started'
  | 'script-arrived'
  | 'request-interrupted'
  | 'license-signal-received'
  | 'license-withdrawn'
  | 'dispatch-created'
  | 'dispatch-withdrawn'
  | 'dispatch-completed'
  | 'resubmit-evaluated'
  | 'todo-created'
  | 'todo-resolved'
  | 'closure-recorded'
  | 'probe-run'
  | 'workstation-switched'
  | 'reset'

/** 一条不可变台账事件。业务字段按需挂载，统一用索引签名容纳探针字段。 */
export interface LedgerEvent {
  id: string
  type: EventType | string
  at: string
  handoverNo?: string
  releaseId?: string
  stage?: StageId | string
  workstationId?: string
  dispatchId?: string | null
  licenseId?: string | null
  attemptId?: string
  source?: EvidenceSource | string
  url?: string
  scriptName?: string
  role?: string
  status?: number
  bytes?: number
  sha256?: string
  buildTag?: string | null
  tagMatch?: boolean
  durationMs?: number
  reason?: string
  transport?: string
  [key: string]: unknown
}

export interface Workstation {
  workstationId: string
  name: string
  role: 'successor' | 'newcomer' | 'guest' | string
  note?: string
}

export interface ReleaseStageDef {
  stageLabel: string
  page: string
  script: string
  scriptName: string
  role: string
  expectBuildTag: string
}

export interface ReleaseDef {
  handoverNo: string
  releaseId: string
  label: string
  kind: ReleaseKind
  buildTag: string
  lockFileUrl: string
  lockFileName: string
  lockSha256: string
  lockedDependencies: Record<string, string>
  builtAt: string
  scopeNote: string
  stages: Record<StageId, ReleaseStageDef>
}

export interface VendorClaim {
  vendorNo: string
  rowId?: number
  library: string
  version: string
  demandStatus: string
  releaseId: string
  scope: ScopeId
  scopeLabel: string
  status: string
  claimed: boolean
  claimedAt: string
  owner: string
  note: string
}

export interface LicenseSignal {
  workstationId: string
  epoch: string
  receivedAt: string
  source?: string
}

export interface LicenseRecord {
  licenseId: string
  handoverNo: string
  vendorNo: string
  releaseId: string
  scope: ScopeId
  name: string
  status: LicenseStatus
  claimedAt: string
  signals: LicenseSignal[]
  withdrawnAt?: string
  withdrawDispatchId?: string
}

export interface EntryRecord {
  entryNo: string
  rowId: number
  entryPath: string
  mountRoute: string
  firstLoad: string
  owner: string
  note: string
  defaultDispatchId: string
  selection: DispatchSelection
}

export interface DispatchSelection {
  releaseId: string
  scopes: ScopeId[]
  stages: StageId[]
  licenseIds: string[]
  workstationId: string
}

export interface Dispatch {
  id: string
  handoverNo: string
  entryNo: string
  entryRowId?: number
  title: string
  selection: DispatchSelection
  status: DispatchStatus
  createdAt: string
  dispatchedBy: string
  withdrawnAt?: string
  withdrawReason?: string
  completedAt?: string
  verdict?: string
  eligibility: {
    requireRealRelease: boolean
    requireMatchingBuildTag: boolean
    requireOwnWorkstation: boolean
    requiredStages: StageId[]
  }
}

export type TodoKind =
  | 'original-started-uncloseable'
  | 'new-workstation-blocked'
  | 'evidence-incomplete'
  | 'manual'

export interface TodoItem {
  id: string
  dedupeKey: string
  handoverNo: string
  kind: TodoKind
  title: string
  detail: string
  status: TodoStatus
  createdAt: string
  lastCheckedAt?: string
  dispatchId?: string
  attemptIds?: string[]
  workstationId?: string
  releaseId?: string
  evidenceRefs?: string[]
  facts?: Record<string, unknown>
}

export interface ClosureRecord {
  id: string
  handoverNo: string
  dispatchId: string
  kind: 'dispatch-passed' | 'original-access-old-license'
  message: string
  createdAt: string
  workstationId: string
  releaseId: string
  evidenceRefs: string[]
  note?: string
}

export interface HandoverInfo {
  handoverNo: string
  title: string
  status: string
  maintainer: string
  successor: string
  handler: string
  changedAt: string
  dependencyChange: { from: Record<string, string>; to: Record<string, string>; note: string }
}

export interface HandoverState {
  version: 1
  handover: HandoverInfo
  workstations: Workstation[]
  releases: ReleaseDef[]
  vendorClaims: VendorClaim[]
  licenses: LicenseRecord[]
  entryRecords: EntryRecord[]
  dispatches: Dispatch[]
  todos: TodoItem[]
  closures: ClosureRecord[]
  events: LedgerEvent[]
}

export interface AttemptStageStatus {
  stage: StageId
  attemptId: string
  startAt: string
  settledAt?: string
  state: 'pending' | 'completed' | 'interrupted'
  source?: string
  workstationId?: string
  dispatchId?: string | null
  licenseId?: string | null
  url?: string
  status?: number
  bytes?: number
  sha256?: string
  buildTag?: string | null
  tagMatch?: boolean
  durationMs?: number
  reason?: string
  arrivalEventIds: string[]
}

export interface AccessAttempt {
  attemptId: string
  handoverNo?: string
  releaseId?: string
  workstationId?: string
  dispatchId?: string | null
  licenseId?: string | null
  source?: string
  startAt: string
  stages: AttemptStageStatus[]
}

export interface ActionResult {
  ok: boolean
  message: string
}

export type ResubmitResult =
  | (ActionResult & { kind: 'completed-closed'; closure?: ClosureRecord; covered?: number; required?: number })
  | (ActionResult & { kind: 'in-progress'; covered: number; required: number; pendingStages: StageId[] })
  | (ActionResult & { kind: 'todo-uncloseable'; todo: TodoItem })
  | (ActionResult & { kind: 'rejected' })
