<template>
  <section class="ho-page" data-testid="handover-page" :data-handover="state.handover.handoverNo">
    <header class="page-head ho-head">
      <div>
        <h2>交接核验</h2>
        <p class="page-desc">
          依赖切换的生产复查：从已经领用的供应记录出发，由入口清单派发同一次真实复查，
          区分旧锁原构建与新依赖构建的使用范围；在<strong>工作台首开、图册首开、点击沿线</strong>三个阶段
          分别核对浏览器实际到达的脚本。证据只追加、不覆盖；撤回后的原访问与新工作位证据各自从真实发布查明。
        </p>
      </div>
      <div class="page-actions ho-toolbar">
        <label class="ws-switch">
          <span>当前工作位</span>
          <select v-model="wsId" class="ws-select" data-testid="workstation-select" @change="onSwitchWs">
            <option v-for="ws in workstationOptions" :key="ws.id" :value="ws.id">{{ ws.label }}</option>
          </select>
        </label>
        <button class="btn" type="button" data-testid="workstation-new-guest" @click="newGuestWs">新建空白工作位</button>
        <button class="btn" type="button" data-testid="handover-refresh" @click="refresh(true)">刷新真实结果</button>
        <button class="btn ghost" type="button" data-testid="handover-reset" @click="resetAll">重置场景</button>
      </div>
    </header>

    <div v-if="notice" class="ho-notice" :class="`notice-${notice.kind}`" data-testid="handover-notice" role="status">
      {{ notice.text }}
    </div>

    <details class="ho-guide" data-testid="handover-guide">
      <summary>本次交接核验的操作路径（与场景逐项对应）</summary>
      <ol>
        <li>交接号 <code>HJ-0001</code> 下有两份仍可实际访问的发布：<b>旧锁发布</b>（vue 3.4.21，old.package-lock.json）与<b>新锁发布</b>（vue 3.5.13，new.package-lock.json）。</li>
        <li>旧工作台、旧图册许可已由接班人工位 <code>WS-LEAD-0001</code> 领取（见“已领用供应记录”）。</li>
        <li>维护人更换依赖并撤回旧许可的在途派发 <code>DSP-HJ0001-OLD</code>（派发行内“撤回派发”）。</li>
        <li>接班人实际打开原已领的旧图册并点击“查看沿线剖面”，用网络拦截让 profile 脚本请求停在“已发出、未返回”；随后在本行“再次提交办理（保持原选择）”。</li>
        <li>系统核对真实开始的原访问：不能用撤回的旧许可办结时，待办中留下“原访问确已开始但不能办结”的事实。</li>
        <li>切换到从未接收旧许可信号的新工作位 <code>WS-NEW-0002</code>（或新建空白工作位），打开同名旧图册：必须被拒并登记拦截待办。</li>
        <li>新工作位自行打开<b>新版图册</b>并点击沿线；凭该工作位自己的三阶段真实证据办理新版复查，不得复制旧结果或他人结果覆盖原记录。</li>
      </ol>
    </details>

    <section class="ho-card ho-banner" data-testid="handover-banner">
      <div class="ho-no">
        交接号 <strong data-testid="handover-no">{{ state.handover.handoverNo }}</strong>
        <span class="ho-status" :data-status="state.handover.status">{{ state.handover.status }}</span>
      </div>
      <p class="ho-title">{{ state.handover.title }}</p>
      <p class="muted">
        {{ state.handover.maintainer }} 更换依赖：vue {{ state.handover.dependencyChange.from.vue }} →
        {{ state.handover.dependencyChange.to.vue }}。{{ state.handover.dependencyChange.note }}
      </p>
    </section>

    <div class="release-grid">
      <article
        v-for="rel in state.releases"
        :key="rel.releaseId"
        class="ho-card release-card"
        :data-release="rel.releaseId"
        :data-kind="rel.kind"
        :data-testid="`release-card-${rel.kind}`"
      >
        <header class="release-head">
          <h3>
            {{ rel.label }}
            <span class="build-tag" :class="rel.kind" :data-testid="`release-build-tag-${rel.kind}`">{{ rel.buildTag }}</span>
          </h3>
          <p class="muted">{{ rel.scopeNote }}</p>
        </header>
        <dl class="kv">
          <dt>锁文件</dt>
          <dd>
            <a :href="rel.lockFileUrl" target="_blank" rel="noopener" :data-testid="`lock-link-${rel.kind}`">{{ rel.lockFileName }}</a>
            <code class="hash">{{ shortHash(rel.lockSha256) }}</code>
          </dd>
          <dt>锁定依赖</dt>
          <dd v-for="(version, name) in rel.lockedDependencies" :key="name">{{ name }}@{{ version }}</dd>
          <dt>构建时间</dt>
          <dd>{{ rel.builtAt.replace('T', ' ').slice(0, 16) }}</dd>
        </dl>
        <div class="stage-mini">
          <div
            v-for="stage in STAGES"
            :key="stage.id"
            class="stage-mini-row"
            :data-stage="stage.id"
            :data-testid="`card-stage-${rel.kind}-${stage.id}`"
          >
            <span class="stage-name">{{ stage.label }}</span>
            <span class="stage-script">{{ rel.stages[stage.id].script }}</span>
            <span class="stage-state" :data-state="cardStage(rel, stage.id)?.state ?? 'not-started'" :data-testid="`card-stage-state-${rel.kind}-${stage.id}`">
              {{ stageStateText(cardStage(rel, stage.id)) }}
            </span>
          </div>
        </div>
        <div class="release-links">
          <a class="btn primary" :href="pageUrl(rel, 'workbench')" target="_blank" rel="noopener" :data-testid="`open-workbench-${rel.kind}`">
            从供应商库打开{{ rel.kind === 'old' ? '旧' : '新' }}工作台
          </a>
          <a class="btn" :href="pageUrl(rel, 'album')" target="_blank" rel="noopener" :data-testid="`open-album-${rel.kind}`">
            打开{{ rel.kind === 'old' ? '旧' : '新' }}同名图册
          </a>
          <RouterLink class="btn ghost" to="/vendor" :data-testid="`goto-vendor-${rel.kind}`">供应商库</RouterLink>
        </div>
      </article>
    </div>

    <section class="ho-card" data-testid="claims-panel">
      <div class="section-head">
        <h3>已领用供应记录与许可信号（供应商库）</h3>
        <RouterLink class="btn ghost" to="/vendor" data-testid="goto-vendor-claims">进入供应商库页面核对原领用记录</RouterLink>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>供应登记编号</th><th>库 / 版号 / 引入</th><th>使用范围</th><th>对应发布</th>
              <th>许可</th><th>许可状态</th><th>本工作位信号</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="claim in state.vendorClaims" :key="claim.vendorNo" :data-testid="`claim-row-${claim.vendorNo}`">
              <td class="nowrap">
                <strong>{{ claim.vendorNo }}</strong>
                <br /><span class="muted">{{ claim.owner }} · {{ claim.claimedAt.slice(0, 10) }} · {{ claim.status }}</span>
              </td>
              <td>{{ claim.library }}<br /><span class="muted">{{ claim.version }} · {{ claim.demandStatus }}</span></td>
              <td>{{ claim.scopeLabel }}</td>
              <td>{{ releaseLabel(claim.releaseId) }}</td>
              <td>{{ licenseOfVendor(claim.vendorNo)?.name ?? '—' }}</td>
              <td>
                <span class="lic-status" :data-status="licenseOfVendor(claim.vendorNo)?.status ?? 'unknown'" :data-testid="`license-status-${claim.vendorNo}`">
                  {{ licenseOfVendor(claim.vendorNo)?.status ?? '—' }}
                </span>
              </td>
              <td>
                <span :data-has-signal="hasSignal(claim)" :data-testid="`signal-${claim.vendorNo}`">
                  {{ signalText(licenseOfVendor(claim.vendorNo)) }}
                </span>
              </td>
              <td class="row-actions">
                <button class="link" type="button" :data-testid="`claim-signal-${claim.vendorNo}`" @click="claimSignal(claim)">接收本工作位信号</button>
                <a class="link" :href="claimPageUrl(claim)" target="_blank" rel="noopener" :data-testid="`claim-open-${claim.vendorNo}`">打开发布</a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="muted panel-note">
        撤回后重新进入原领用记录，这里与供应商库仍可查到旧版请求的实际结果——证据台账按事件永久追加，撤回只改变办理资格，不删除旧记录。
      </p>
    </section>

    <section class="ho-card" data-testid="dispatches-panel">
      <div class="section-head">
        <h3>入口清单 · 派发同一次真实复查</h3>
        <div class="page-actions dispatch-create">
          <select v-model="newDispatchEntry" class="ws-select" data-testid="new-dispatch-entry" aria-label="选择入口清单记录">
            <option v-for="entry in state.entryRecords" :key="entry.entryNo" :value="entry.entryNo">
              {{ entry.entryNo }} · {{ entry.note }}
            </option>
          </select>
          <button class="btn primary" type="button" data-testid="create-dispatch" @click="createDispatch">
            从入口清单派发复查（当前工作位 {{ wsId }}）
          </button>
          <RouterLink class="btn" to="/entry" data-testid="goto-entry">前往入口清单</RouterLink>
        </div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>派发号 / 时间</th><th>入口</th><th>交接号</th><th>发布与阶段</th><th>资格工作位</th>
              <th>派发状态</th><th>阶段资格核验</th><th>办理操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in state.dispatches" :key="d.id" :data-testid="`dispatch-row-${d.id}`" :data-status="d.status">
              <td class="nowrap">
                <strong data-testid="dispatch-id">{{ d.id }}</strong>
                <br /><span class="muted">{{ d.createdAt.replace('T', ' ').slice(5, 16) }} · {{ d.dispatchedBy }}</span>
              </td>
              <td>{{ d.entryNo }}</td>
              <td>{{ d.handoverNo }}</td>
              <td>
                {{ releaseLabel(d.selection.releaseId) }}
                <br /><span class="muted">{{ d.selection.stages.map((s) => STAGE_LABELS[s]).join(' / ') }}</span>
              </td>
              <td class="nowrap">{{ d.selection.workstationId }}
                <br v-if="d.withdrawnAt" /><span v-if="d.withdrawnAt" class="danger-text">撤回 {{ d.withdrawnAt.replace('T', ' ').slice(5, 16) }}</span>
              </td>
              <td>
                <span class="dsp-status" :data-status="d.status" data-testid="dispatch-status">{{ d.status }}</span>
              </td>
              <td>
                <span
                  v-for="stage in d.eligibility.requiredStages"
                  :key="stage"
                  class="cov-chip"
                  :data-testid="`cov-${d.id}-${stage}`"
                  :data-state="coverageOf(d, stage)?.state ?? 'not-started'"
                >
                  {{ STAGE_LABELS[stage] }} {{ coverageMark(d, stage) }}
                </span>
              </td>
              <td class="row-actions">
                <a
                  class="link"
                  :href="dispatchAlbumUrl(d)"
                  target="_blank"
                  rel="noopener"
                  :data-testid="`dispatch-open-album-${d.id}`"
                >打开对应图册</a>
                <button
                  class="link"
                  type="button"
                  :data-testid="`probe-${d.id}`"
                  :disabled="busyDispatchId === d.id"
                  @click="runProbe(d)"
                >{{ busyDispatchId === d.id ? '正在真实取脚本…' : '执行三阶段真实复查' }}</button>
                <button class="link" type="button" :data-testid="`resubmit-${d.id}`" @click="resubmitDispatchRow(d)">
                  再次提交办理（保持原选择）
                </button>
                <button
                  class="link danger-link"
                  type="button"
                  :data-testid="`withdraw-${d.id}`"
                  :disabled="d.status === '已撤回'"
                  @click="withdrawDispatchRow(d)"
                >撤回派发</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="muted panel-note">
        入口清单只凭符合该次派发资格的证据办理：证据必须来自该交接号、该发布、该派发工作位自己打开的真实页面或真实 fetch，
        且脚本构建标记与对应锁文件一致；其它工作位或最新一轮结果不能顶替。
      </p>
    </section>

    <section class="ho-card" data-testid="todo-panel">
      <div class="section-head">
        <h3>待办清单</h3>
        <span class="muted" data-testid="todo-count">{{ state.todos.length }} 项</span>
      </div>
      <p v-if="!state.todos.length" class="muted">暂无待办。</p>
      <article
        v-for="todo in state.todos"
        :key="todo.id"
        class="todo-item"
        :data-testid="`todo-row-${todo.id}`"
        :data-kind="todo.kind"
        :data-status="todo.status"
      >
        <div class="todo-head">
          <strong data-testid="todo-title">{{ todo.title }}</strong>
          <span class="todo-status" :data-status="todo.status">{{ todo.status }}</span>
        </div>
        <p class="todo-detail" data-testid="todo-detail">{{ todo.detail }}</p>
        <div class="todo-meta muted">
          <span>{{ todo.id }}</span>
          <span>工作位：{{ todo.workstationId ?? '—' }}</span>
          <span>创建：{{ todo.createdAt.replace('T', ' ').slice(0, 19) }}</span>
          <span v-if="todo.facts?.latestOutcome">最新真实结局已投影到事实字段（原始事件不变）</span>
        </div>
        <button
          v-if="todo.status === '待处理'"
          class="btn"
          type="button"
          :data-testid="`todo-resolve-${todo.id}`"
          @click="resolveTodo(todo)"
        >标记已处理</button>
      </article>
    </section>

    <section class="ho-card" data-testid="evidence-panel">
      <div class="section-head">
        <h3>真实脚本证据台账（追加式，不允许复制最新结果覆盖原记录）</h3>
        <div class="page-actions evidence-filters">
          <label class="filter-inline">
            发布
            <select v-model="evidenceFilter.release" class="ws-select" data-testid="evidence-filter-release">
              <option value="">全部发布</option>
              <option value="rel-old-lock-3.4.21">旧锁发布</option>
              <option value="rel-new-lock-3.5.13">新锁发布</option>
            </select>
          </label>
          <label class="filter-inline">
            阶段
            <select v-model="evidenceFilter.stage" class="ws-select" data-testid="evidence-filter-stage">
              <option value="">全部阶段</option>
              <option v-for="stage in STAGES" :key="stage.id" :value="stage.id">{{ stage.label }}</option>
            </select>
          </label>
          <span class="muted" data-testid="evidence-count">{{ filteredEvidence.length }} 条事件</span>
          <button class="btn" type="button" data-testid="evidence-refresh" @click="refresh(true)">重新读取真实台账</button>
        </div>
      </div>
      <div class="table-scroll evidence-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>时间</th><th>发布</th><th>阶段</th><th>实际到达脚本</th><th>HTTP / 字节</th>
              <th>构建标记核验</th><th>工作位</th><th>来源 / 事件</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="ev in filteredEvidence"
              :key="ev.id"
              :data-testid="`evidence-row-${ev.id}`"
              :data-type="String(ev.type)"
              data-immutable="true"
            >
              <td class="nowrap">{{ fmtTime(ev.at) }}</td>
              <td>{{ releaseKindLabel(ev.releaseId) }}</td>
              <td>{{ stageLabel(ev.stage) }}</td>
              <td class="script-cell">
                <span>{{ ev.url ?? '—' }}</span>
                <code v-if="ev.sha256" class="hash" :title="String(ev.sha256)">sha256:{{ shortHash(String(ev.sha256), 12) }}</code>
              </td>
              <td class="nowrap">{{ ev.status ?? '—' }} / {{ ev.bytes ?? '—' }}</td>
              <td>
                <span class="build-tag" :class="tagClass(ev)" :data-tag-match="String(ev.tagMatch)" data-testid="evidence-tag">
                  {{ ev.buildTag ?? '—' }}
                </span>
              </td>
              <td class="nowrap">{{ ev.workstationId ?? '—' }}</td>
              <td class="source-cell">
                <span>{{ sourceLabel(ev.source) }}</span>
                <br />
                <span :data-event-type="String(ev.type)" class="event-label">{{ eventLabel(ev.type) }}</span>
                <span v-if="ev.reason" class="danger-text">；{{ ev.reason }}</span>
              </td>
            </tr>
            <tr v-if="!filteredEvidence.length">
              <td colspan="8" class="empty-state">
                暂无真实脚本证据：从发布卡打开工作台/图册并点击沿线，或对派发执行“三阶段真实复查”。
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <details class="raw-events">
        <summary>查看完整原始事件 JSON</summary>
        <pre data-testid="raw-events-json">{{ JSON.stringify(state.events, null, 2) }}</pre>
      </details>
    </section>

    <section v-if="state.closures.length" class="ho-card" data-testid="closures-panel">
      <h3>办结记录（每次办结新增记录，原始证据不动）</h3>
      <article
        v-for="closure in state.closures"
        :key="closure.id"
        class="closure-item"
        data-testid="closure-row"
        :data-kind="closure.kind"
      >
        <strong>{{ closure.id }} · {{ closure.kind === 'original-access-old-license' ? '原真实访问按旧许可结束' : '入口派发复查办结' }}</strong>
        <p>{{ closure.message }}</p>
        <div class="muted">
          {{ closure.createdAt.replace('T', ' ').slice(0, 19) }}｜工作位 {{ closure.workstationId }}｜
          发布 {{ releaseLabel(closure.releaseId) }}｜引用证据 {{ closure.evidenceRefs.length }} 条
          <span v-if="closure.note">｜{{ closure.note }}</span>
        </div>
      </article>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

import {
  STAGE_LABELS,
  dispatchFromEntry as engineDispatchFromEntry,
  receiveLicenseSignal as engineReceiveSignal,
  resubmitDispatch as engineResubmit,
  resolveTodo as engineResolveTodo,
  selectStageAccesses,
  withdrawDispatch as engineWithdraw,
  evaluateCoverage,
} from '@/handover/engine'
import { installHandoverFacade } from '@/handover/facade'
import { runReleaseProbe } from '@/handover/probe'
import { handoverService } from '@/handover/service'
import type {
  AttemptStageStatus,
  Dispatch,
  HandoverState,
  LedgerEvent,
  ReleaseDef,
  StageId,
  VendorClaim,
} from '@/handover/types'
import { buildDispatchPageUrl, buildReleasePageUrl, licenseIdForScope } from '@/handover/urls'
import { createGuestWorkstationId, getWorkstationId, setConsoleWorkstation } from '@/handover/workstation'

const STAGES: { id: StageId; label: string }[] = [
  { id: 'workbench-open', label: STAGE_LABELS['workbench-open'] },
  { id: 'album-open', label: STAGE_LABELS['album-open'] },
  { id: 'route-click', label: STAGE_LABELS['route-click'] },
]

const state = ref<HandoverState>(handoverService.getState())
const wsId = ref<string>(getWorkstationId())
const notice = ref<{ kind: 'ok' | 'warn' | 'error'; text: string } | null>(null)
const busyDispatchId = ref<string>('')
const newDispatchEntry = ref<string>('ENTR-HO-OLD')
const evidenceFilter = ref<{ release: string; stage: string }>({ release: '', stage: '' })

let pollTimer: number | undefined
let channel: BroadcastChannel | null = null

const accesses = computed(() => selectStageAccesses(state.value.events))

const coverageMap = computed(() => {
  const map = new Map<string, ReturnType<typeof evaluateCoverage>>()
  for (const dispatch of state.value.dispatches) {
    map.set(dispatch.id, evaluateCoverage(state.value, dispatch, dispatch.selection.workstationId, accesses.value))
  }
  return map
})

const allEvidence = computed<LedgerEvent[]>(() =>
  state.value.events
    .filter((event) => event.type === 'access-started' || event.type === 'script-arrived' || event.type === 'request-interrupted')
    .slice()
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
)

const filteredEvidence = computed(() =>
  allEvidence.value.filter(
    (event) =>
      (!evidenceFilter.value.release || event.releaseId === evidenceFilter.value.release) &&
      (!evidenceFilter.value.stage || event.stage === evidenceFilter.value.stage),
  ),
)

const workstationOptions = computed(() => {
  const options = state.value.workstations.map((ws) => ({ id: ws.workstationId, label: `${ws.workstationId} · ${ws.name}` }))
  const known = new Set(options.map((option) => option.id))
  for (const access of accesses.value) {
    const id = access.stages[0]?.workstationId ?? access.workstationId
    if (id && !known.has(id)) {
      known.add(id)
      options.push({ id, label: `${id} · 访问证据中出现的工作位` })
    }
  }
  if (!known.has(wsId.value)) options.unshift({ id: wsId.value, label: `${wsId.value} · 当前工作位（无预置档案）` })
  return options
})

function releaseById(releaseId?: string): ReleaseDef | undefined {
  return state.value.releases.find((release) => release.releaseId === releaseId)
}

function releaseLabel(releaseId?: string): string {
  const release = releaseById(releaseId)
  return release ? `${release.label}（${release.buildTag}）` : releaseId ?? '—'
}

function releaseKindLabel(releaseId?: string): string {
  const release = releaseById(releaseId)
  if (!release) return releaseId ?? '—'
  return release.kind === 'old' ? '旧锁发布' : '新锁发布'
}

function licenseOfVendor(vendorNo: string) {
  return state.value.licenses.find((license) => license.vendorNo === vendorNo)
}

function hasSignal(claim: VendorClaim): boolean {
  const license = licenseOfVendor(claim.vendorNo)
  return !!license?.signals.some((signal) => signal.workstationId === wsId.value)
}

function signalText(license: ReturnType<typeof licenseOfVendor>): string {
  if (!license) return '—'
  const mine = license.signals.find((signal) => signal.workstationId === wsId.value)
  if (mine) return `已接收（${mine.workstationId}）`
  const others = license.signals.map((signal) => signal.workstationId).join('、')
  return `本工作位未接收；已有信号：${others || '无'}`
}

function shortHash(value: string, size = 8): string {
  return value.length > size + 2 ? `${value.slice(0, size)}…` : value
}

function fmtTime(at: string): string {
  const parsed = Date.parse(at)
  if (!Number.isFinite(parsed)) return at
  const date = new Date(parsed)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function stageLabel(stage?: string): string {
  if (!stage) return '—'
  return STAGE_LABELS[stage as StageId] ?? stage
}

function sourceLabel(source?: string): string {
  if (source === 'release-page') return '真实发布页'
  if (source === 'active-probe') return '交接台真实fetch'
  if (source === 'seed') return '场景种子'
  if (source === 'entry-list') return '入口清单'
  return source ?? '—'
}

function eventLabel(type: string): string {
  const map: Record<string, string> = {
    'access-started': '脚本请求已发出',
    'script-arrived': '脚本实际到达',
    'request-interrupted': '请求中断',
    'dispatch-created': '派发创建',
    'dispatch-withdrawn': '派发撤回',
    'dispatch-completed': '派发办结',
    'resubmit-evaluated': '再次提交核对',
    'todo-created': '待办登记',
    'todo-resolved': '待办处理',
    'closure-recorded': '办结记录',
    'license-signal-received': '许可信号接收',
    'license-withdrawn': '许可撤回',
    'probe-run': '三阶段复查完成',
    'workstation-switched': '工作位切换',
  }
  return map[type] ?? type
}

function tagClass(event: LedgerEvent): string {
  if (event.tagMatch === true) return 'tag-ok'
  if (event.tagMatch === false) return 'tag-bad'
  return 'tag-neutral'
}

function cardStage(release: ReleaseDef, stage: StageId): AttemptStageStatus | undefined {
  let best: AttemptStageStatus | undefined
  for (const access of accesses.value) {
    if (access.releaseId !== release.releaseId) continue
    if (access.workstationId !== wsId.value) continue
    for (const item of access.stages) {
      if (item.stage !== stage) continue
      if (!best || Date.parse(item.startAt) > Date.parse(best.startAt)) best = item
    }
  }
  return best
}

function stageStateText(item?: AttemptStageStatus): string {
  if (!item) return '未打开'
  if (item.state === 'completed') return item.tagMatch === false ? '到达但标记不符' : '已到达 ✓'
  if (item.state === 'interrupted') return '已中断 ✗'
  return '请求在途…'
}

function coverageOf(dispatch: Dispatch, stage: StageId): AttemptStageStatus | undefined {
  return coverageMap.value.get(dispatch.id)?.perStage[stage]
}

function coverageMark(dispatch: Dispatch, stage: StageId): string {
  const item = coverageOf(dispatch, stage)
  if (!item) return '○'
  if (item.state === 'completed' && item.tagMatch !== false) return '✓'
  if (item.state === 'interrupted') return '✗'
  return '…'
}

function pageUrl(release: ReleaseDef, target: 'workbench' | 'album'): string {
  return buildReleasePageUrl(release, target, wsId.value)
}

function claimPageUrl(claim: VendorClaim): string {
  const release = releaseById(claim.releaseId)
  if (!release) return '#'
  const license = licenseOfVendor(claim.vendorNo)
  return buildReleasePageUrl(release, claim.scope === 'workbench' ? 'workbench' : 'album', wsId.value, {
    ...(license ? { lic: license.licenseId } : {}),
    ho: state.value.handover.handoverNo,
  })
}

function dispatchAlbumUrl(dispatch: Dispatch): string {
  const release = releaseById(dispatch.selection.releaseId)
  if (!release) return '#'
  const licenseId = licenseIdForScope(dispatch, 'album')
  return buildDispatchPageUrl(dispatch, release, 'album', dispatch.selection.workstationId, licenseId)
}

function showNotice(kind: 'ok' | 'warn' | 'error', text: string): void {
  notice.value = { kind, text }
}

async function refresh(announce = false): Promise<void> {
  try {
    state.value = await handoverService.poll()
    if (announce) showNotice('ok', '已从真实发布与共享台账重新读取结果；历史证据保持原样，未做覆盖。')
  } catch (error) {
    showNotice('error', error instanceof Error ? error.message : '台账刷新失败')
  }
}

function onSwitchWs(): void {
  setConsoleWorkstation(wsId.value)
  showNotice('ok', `已切换到工作位 ${wsId.value}；此后打开的发布页脚本证据按该工作位身份归属。`)
  void refresh(false)
}

function newGuestWs(): void {
  wsId.value = createGuestWorkstationId()
  setConsoleWorkstation(wsId.value)
  showNotice('warn', `已新建空白工作位 ${wsId.value}：它从未接收过旧许可信号，打开旧同名图册将被资格闸门拒绝。`)
}

async function resetAll(): Promise<void> {
  await handoverService.reset()
  state.value = handoverService.getState()
  wsId.value = getWorkstationId()
  newDispatchEntry.value = 'ENTR-HO-OLD'
  evidenceFilter.value = { release: '', stage: '' }
  showNotice('ok', '交接场景已重置为标准种子：两份发布、四条领用许可、两个入口派发均已恢复初始状态。')
}

async function runEngineAction<T>(fn: (current: HandoverState) => { state: HandoverState; result: T }): Promise<T> {
  await handoverService.bootstrap()
  const outcome = fn(handoverService.getState())
  state.value = await handoverService.commit(outcome.state)
  return outcome.result
}

async function createDispatch(): Promise<void> {
  const result = await runEngineAction((current) =>
    engineDispatchFromEntry(current, { entryNo: newDispatchEntry.value, workstationId: wsId.value }),
  )
  showNotice(result.ok ? 'ok' : 'error', result.message)
}

async function withdrawDispatchRow(dispatch: Dispatch): Promise<void> {
  const result = await runEngineAction((current) => engineWithdraw(current, dispatch.id))
  showNotice(result.ok ? 'warn' : 'error', result.message)
}

async function claimSignal(claim: VendorClaim): Promise<void> {
  const license = licenseOfVendor(claim.vendorNo)
  if (!license) {
    showNotice('error', `供应记录 ${claim.vendorNo} 没有关联许可`)
    return
  }
  const result = await runEngineAction((current) => engineReceiveSignal(current, license.licenseId, wsId.value))
  showNotice(result.ok ? 'ok' : 'error', result.message)
}

async function resolveTodo(todo: { id: string }): Promise<void> {
  state.value = await handoverService.resolveTodo(todo.id)
  showNotice('ok', '待办已标记处理；原始事实与证据仍保留在台账中。')
}

async function resubmitDispatchRow(dispatch: Dispatch): Promise<void> {
  const result = await runEngineAction((current) => engineResubmit(current, dispatch.id, wsId.value))
  if (result.kind === 'todo-uncloseable') {
    showNotice('warn', result.message)
  } else if (result.ok) {
    showNotice('ok', result.message)
  } else {
    showNotice('error', result.message)
  }
}

async function runProbe(dispatch: Dispatch): Promise<void> {
  const release = releaseById(dispatch.selection.releaseId)
  if (!release) {
    showNotice('error', '找不到该派发对应的真实发布定义')
    return
  }
  busyDispatchId.value = dispatch.id
  try {
    const { events, results } = await runReleaseProbe(release, dispatch.selection.stages, {
      workstationId: dispatch.selection.workstationId,
      dispatchId: dispatch.id,
      licenseId: dispatch.selection.licenseIds[0],
    })
    state.value = await handoverService.recordEvents(events)
    const summary = results.map((item) => `${item.stageLabel}:${item.ok ? '到达且标记一致' : '异常'}`).join('；')
    // 证据落账后立即按同一派发资格办理一次，使齐备的三阶段复查直接办结。
    const verdict = await runEngineAction((current) => engineResubmit(current, dispatch.id, wsId.value))
    if (verdict.kind === 'completed-closed') {
      showNotice('ok', `真实复查完成（${summary}）；${verdict.message}`)
    } else if (verdict.kind === 'todo-uncloseable') {
      showNotice('warn', `真实复查完成（${summary}）；但该派发已撤回，${verdict.message}`)
    } else {
      showNotice('ok', `真实复查完成（${summary}）。${verdict.message}`)
    }
  } catch (error) {
    showNotice('error', error instanceof Error ? error.message : '真实复查执行失败')
  } finally {
    busyDispatchId.value = ''
  }
}

function onStorage(): void {
  void refresh(false)
}

function onChannelMessage(event: MessageEvent): void {
  if (event.data?.type === 'event') void refresh(false)
}

onMounted(async () => {
  installHandoverFacade()
  state.value = await handoverService.bootstrap()
  wsId.value = getWorkstationId()
  pollTimer = window.setInterval(() => {
    void refresh(false)
  }, 1200)
  window.addEventListener('storage', onStorage)
  try {
    channel = new BroadcastChannel('chunk-station-handover')
    channel.onmessage = onChannelMessage
  } catch {
    channel = null
  }
})

onUnmounted(() => {
  if (pollTimer) window.clearInterval(pollTimer)
  window.removeEventListener('storage', onStorage)
  channel?.close()
})
</script>

<style scoped>
.ho-page { display: flex; flex-direction: column; gap: 16px; }
.ho-head { align-items: flex-start; }
.ho-toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.ws-switch { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
.ws-select { min-height: 40px; border: 1px solid #9eafa4; border-radius: 6px; padding: 6px 10px; font: inherit; background: #fff; max-width: 320px; }
.ho-notice { border-radius: 10px; padding: 12px 16px; font-size: 14px; line-height: 1.6; border: 1px solid; }
.notice-ok { background: #eaf6ee; border-color: #9bd3b4; color: #14532d; }
.notice-warn { background: #fdf6e7; border-color: #e6c98f; color: #8a5a12; }
.notice-error { background: #fdecea; border-color: #f0a8a0; color: #b42318; }
.ho-guide { background: #fff; border: 1px solid var(--border); border-radius: 10px; padding: 12px 18px; font-size: 13px; line-height: 1.9; }
.ho-guide summary { cursor: pointer; font-weight: 700; color: #344e40; min-height: 32px; }
.ho-guide ol { margin: 10px 0 4px; padding-left: 22px; }
.ho-guide code { background: #eef2f7; border-radius: 4px; padding: 1px 6px; font-size: 12px; }
.ho-card { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; }
.ho-banner { display: flex; flex-direction: column; gap: 6px; background: linear-gradient(120deg, #f3f8f4, #fff); }
.ho-no { font-size: 15px; color: var(--muted); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.ho-no strong { font-size: 22px; color: #163e32; font-family: ui-monospace, monospace; }
.ho-status { font-size: 12px; border-radius: 999px; padding: 3px 12px; background: #e6ede7; color: #344e40; border: 1px solid #cfdbd5; }
.ho-title { margin: 0; font-size: 16px; font-weight: 700; color: #192e27; }
.muted { color: var(--muted); font-size: 12px; }
.danger-text { color: #b42318; }
.danger-link { color: #b42318; }
.section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
.section-head h3 { margin: 0; font-size: 17px; color: #163e32; }
.dispatch-create { flex-wrap: wrap; }
.release-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 16px; }
.release-card { display: flex; flex-direction: column; gap: 12px; }
.release-head h3 { margin: 0 0 6px; font-size: 17px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.build-tag { font-family: ui-monospace, monospace; font-size: 11px; border-radius: 6px; padding: 3px 8px; border: 1px solid; white-space: nowrap; }
.build-tag.old { background: #fdf3e3; border-color: #e6c98f; color: #8a5a12; }
.build-tag.new { background: #e3f4ea; border-color: #9bd3b4; color: #14532d; }
.tag-ok { background: #e3f4ea; border-color: #9bd3b4; color: #14532d; }
.tag-bad { background: #fdecea; border-color: #f0a8a0; color: #b42318; }
.tag-neutral { background: #eef2f7; border-color: #d8dee6; color: #475569; }
.kv { display: grid; grid-template-columns: 86px 1fr; gap: 6px 12px; margin: 0; font-size: 13px; }
.kv dt { color: var(--muted); }
.kv dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.hash { font-family: ui-monospace, monospace; font-size: 11px; color: #50665e; margin-left: 6px; }
.stage-mini { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
.stage-mini-row { display: grid; grid-template-columns: 96px 1fr auto; gap: 8px; align-items: center; padding: 8px 10px; font-size: 12px; border-bottom: 1px solid #eef2ef; }
.stage-mini-row:last-child { border-bottom: 0; }
.stage-name { font-weight: 700; color: #344e40; white-space: nowrap; }
.stage-script { font-family: ui-monospace, monospace; color: #50665e; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.stage-state { white-space: nowrap; border-radius: 999px; padding: 2px 10px; font-size: 11px; background: #eef2f7; color: #64748b; }
.stage-state[data-state="completed"] { background: #e3f4ea; color: #14532d; }
.stage-state[data-state="pending"] { background: #fdf3e3; color: #8a5a12; }
.stage-state[data-state="interrupted"] { background: #fdecea; color: #b42318; }
.release-links { display: flex; gap: 8px; flex-wrap: wrap; margin-top: auto; }
.release-links .btn { text-decoration: none; display: inline-flex; align-items: center; }
.lic-status, .dsp-status, .todo-status { border-radius: 999px; padding: 2px 10px; font-size: 12px; white-space: nowrap; border: 1px solid; }
.lic-status[data-status="已领取"], .dsp-status[data-status="已完成"], .todo-status[data-status="已处理"] { background: #e3f4ea; border-color: #9bd3b4; color: #14532d; }
.lic-status[data-status="已撤回"], .dsp-status[data-status="已撤回"] { background: #fdecea; border-color: #f0a8a0; color: #b42318; }
.dsp-status[data-status="派发中"] { background: #fdf3e3; border-color: #e6c98f; color: #8a5a12; }
.todo-status[data-status="待处理"] { background: #fdf3e3; border-color: #e6c98f; color: #8a5a12; }
.cov-chip { display: inline-block; margin: 2px 4px 2px 0; border-radius: 6px; padding: 2px 8px; font-size: 11px; background: #eef2f7; color: #475569; border: 1px solid #d8dee6; white-space: nowrap; }
.cov-chip[data-state="completed"] { background: #e3f4ea; border-color: #9bd3b4; color: #14532d; }
.cov-chip[data-state="pending"] { background: #fdf3e3; border-color: #e6c98f; color: #8a5a12; }
.cov-chip[data-state="interrupted"] { background: #fdecea; border-color: #f0a8a0; color: #b42318; }
.panel-note { margin: 12px 0 0; line-height: 1.7; }
.nowrap { white-space: nowrap; }
.todo-item { border: 1px solid var(--border); border-left: 4px solid #ab6e29; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; background: #fcfdfc; }
.todo-item[data-kind="new-workstation-blocked"] { border-left-color: #b42318; }
.todo-item[data-status="已处理"] { opacity: 0.72; border-left-color: #2f7d5b; }
.todo-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.todo-detail { font-size: 13px; line-height: 1.8; margin: 8px 0; }
.todo-meta { display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 8px; }
.evidence-filters { align-items: flex-end; }
.filter-inline { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
.evidence-scroll { max-height: 520px; overflow-y: auto; }
.script-cell code { display: block; margin-top: 2px; }
.source-cell { font-size: 12px; line-height: 1.6; }
.event-label { color: #344e40; }
.raw-events { margin-top: 12px; }
.raw-events summary { cursor: pointer; font-size: 13px; color: var(--muted); min-height: 28px; }
.raw-events pre { background: #1e293b; color: #e2e8f0; border-radius: 8px; padding: 14px; font-size: 11px; max-height: 360px; overflow: auto; }
.closure-item { border: 1px solid #9bd3b4; background: #f4faf6; border-radius: 10px; padding: 12px 16px; margin-bottom: 10px; font-size: 13px; line-height: 1.7; }
.closure-item p { margin: 6px 0; }
@media (max-width: 720px) {
  .release-grid { grid-template-columns: 1fr; }
  .stage-mini-row { grid-template-columns: 80px 1fr; }
  .stage-state { grid-column: 2; justify-self: start; }
  .ho-toolbar { align-items: stretch; }
  .ws-select { max-width: none; width: 100%; }
}
</style>
