<template>
  <section class="vendor-ho-panel" data-testid="vendor-handover-panel">
    <header class="vhp-head">
      <div>
        <h3>供应商库 · 交接核验实际结果（交接号 {{ state.handover.handoverNo }}）</h3>
        <p class="vhp-desc">
          从已领用的供应记录出发，旧版请求的脚本到达证据按事件永久留存；撤回只改变办理资格，
          重新进入本页仍可查到旧版请求的实际结果，且不会被最新一轮结果覆盖。
        </p>
      </div>
      <RouterLink class="btn primary" to="/handover" data-testid="vendor-panel-open-console">打开交接核验台</RouterLink>
    </header>

    <div v-for="claim in state.vendorClaims" :key="claim.vendorNo" class="vhp-claim" :data-testid="`vendor-claim-panel-${claim.vendorNo}`">
      <div class="vhp-claim-head">
        <strong data-testid="vendor-claim-no">{{ claim.vendorNo }}</strong>
        <span class="vhp-scope">{{ claim.scopeLabel }} · {{ claim.library }}@{{ claim.version }}</span>
        <span class="vhp-tag" :class="releaseOf(claim.releaseId)?.kind">{{ releaseOf(claim.releaseId)?.buildTag }}</span>
        <span class="vhp-lic" :data-status="licenseOf(claim.vendorNo)?.status">
          许可：{{ licenseOf(claim.vendorNo)?.status ?? '—' }}
        </span>
        <a
          class="link"
          :href="openHref(claim)"
          target="_blank"
          rel="noopener"
          :data-testid="`vendor-panel-open-${claim.vendorNo}`"
        >打开对应真实发布</a>
      </div>
      <ul class="vhp-evidence" :data-testid="`vendor-evidence-list-${claim.vendorNo}`">
        <li
          v-for="ev in evidenceForClaim(claim)"
          :key="ev.id"
          class="vhp-ev-row"
          :data-testid="`vendor-evidence-${ev.id}`"
          :data-type="String(ev.type)"
        >
          <span class="vhp-time">{{ fmtTime(ev.at) }}</span>
          <span class="vhp-stage">{{ stageLabel(ev.stage) }}</span>
          <span class="vhp-type" :data-event-type="String(ev.type)">{{ eventLabel(ev.type) }}</span>
          <span class="vhp-script">{{ ev.url ?? '—' }}</span>
          <span class="vhp-result">
            <template v-if="ev.type === 'script-arrived'">HTTP {{ ev.status ?? 200 }} · {{ ev.bytes ?? '—' }}B ·
              <b :class="ev.tagMatch === false ? 'vhp-bad' : 'vhp-ok'">{{ ev.buildTag ?? '无标记' }}</b>
            </template>
            <template v-else-if="ev.type === 'request-interrupted'"><b class="vhp-bad">中断：{{ ev.reason ?? '未知' }}</b></template>
            <template v-else>请求已发出（等待响应）</template>
          </span>
          <span class="vhp-ws">{{ ev.workstationId ?? '—' }}</span>
        </li>
        <li v-if="!evidenceForClaim(claim).length" class="vhp-empty">
          暂无该领用记录关联的真实脚本事件；可从“打开对应真实发布”实际打开工作台/图册并点击沿线。
        </li>
      </ul>
    </div>

    <div v-if="state.todos.length" class="vhp-todos" data-testid="vendor-panel-todos">
      <h4>关联待办事实</h4>
      <p v-for="todo in state.todos" :key="todo.id" class="vhp-todo" :data-testid="`vendor-panel-todo-${todo.id}`">
        <strong>{{ todo.title }}</strong>（{{ todo.status }}）—— {{ todo.detail }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import { STAGE_LABELS } from '@/handover/engine'
import { handoverService } from '@/handover/service'
import type { HandoverState, LedgerEvent, VendorClaim } from '@/handover/types'
import { buildReleasePageUrl } from '@/handover/urls'
import { getWorkstationId } from '@/handover/workstation'

const state = ref<HandoverState>(handoverService.getState())
let timer: ReturnType<typeof setInterval> | undefined

function releaseOf(releaseId: string) {
  return state.value.releases.find((release) => release.releaseId === releaseId)
}

function licenseOf(vendorNo: string) {
  return state.value.licenses.find((license) => license.vendorNo === vendorNo)
}

function openHref(claim: VendorClaim): string {
  const release = releaseOf(claim.releaseId)
  if (!release) return '#'
  const license = licenseOf(claim.vendorNo)
  return buildReleasePageUrl(release, claim.scope === 'workbench' ? 'workbench' : 'album', getWorkstationId(), {
    ...(license ? { lic: license.licenseId } : {}),
  })
}

function evidenceForClaim(claim: VendorClaim): LedgerEvent[] {
  const scopeStages = claim.scope === 'workbench' ? ['workbench-open'] : ['album-open', 'route-click']
  return state.value.events
    .filter((event) => event.releaseId === claim.releaseId && scopeStages.includes(String(event.stage)))
    .filter((event) => event.type === 'access-started' || event.type === 'script-arrived' || event.type === 'request-interrupted')
    .slice()
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 30)
}

function stageLabel(stage?: string): string {
  if (!stage) return '—'
  return STAGE_LABELS[stage as keyof typeof STAGE_LABELS] ?? stage
}

function eventLabel(type: string): string {
  const map: Record<string, string> = {
    'access-started': '请求发出',
    'script-arrived': '脚本到达',
    'request-interrupted': '请求中断',
  }
  return map[type] ?? type
}

function fmtTime(at: string): string {
  const date = new Date(Date.parse(at))
  if (Number.isNaN(date.getTime())) return at
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

async function refresh() {
  try {
    state.value = await handoverService.poll()
  } catch {
    /* 面板保留上次快照 */
  }
}

onMounted(async () => {
  state.value = await handoverService.bootstrap()
  timer = setInterval(() => void refresh(), 2000)
  window.addEventListener('storage', refresh)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
  window.removeEventListener('storage', refresh)
})
</script>

<style scoped>
.vhp-panel { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 16px 18px; margin: 14px 0; }
.vhp-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 10px; }
.vhp-head h3 { margin: 0 0 4px; font-size: 17px; color: #163e32; }
.vhp-desc { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.7; max-width: 860px; }
.vhp-claim { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; background: #fcfdfc; }
.vhp-claim-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; margin-bottom: 8px; }
.vhp-scope { color: var(--muted); }
.vhp-tag { font-family: ui-monospace, monospace; font-size: 11px; border-radius: 6px; padding: 2px 8px; border: 1px solid; }
.vhp-tag.old { background: #fdf3e3; border-color: #e6c98f; color: #8a5a12; }
.vhp-tag.new { background: #e3f4ea; border-color: #9bd3b4; color: #14532d; }
.vhp-lic { border-radius: 999px; padding: 2px 10px; font-size: 12px; border: 1px solid #cfdbd5; color: #344e40; background: #e6ede7; }
.vhp-lic[data-status="已撤回"] { background: #fdecea; border-color: #f0a8a0; color: #b42318; }
.vhp-evidence { list-style: none; margin: 0; padding: 0; }
.vhp-ev-row { display: grid; grid-template-columns: 132px 96px 84px minmax(180px, 1.4fr) minmax(220px, 1.6fr) 130px; gap: 8px; align-items: center; font-size: 12px; padding: 6px 8px; border-bottom: 1px solid #eef2ef; }
.vhp-ev-row:last-child { border-bottom: 0; }
.vhp-time { color: var(--muted); font-family: ui-monospace, monospace; }
.vhp-stage { font-weight: 700; color: #344e40; white-space: nowrap; }
.vhp-type { color: #475569; white-space: nowrap; }
.vhp-script { font-family: ui-monospace, monospace; color: #50665e; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vhp-result { line-height: 1.5; }
.vhp-ws { color: var(--muted); font-family: ui-monospace, monospace; white-space: nowrap; }
.vhp-ok { color: #14532d; }
.vhp-bad { color: #b42318; }
.vhp-empty { font-size: 12px; color: var(--muted); padding: 6px 8px; }
.vhp-todos { border-top: 1px dashed var(--border); margin-top: 8px; padding-top: 8px; }
.vhp-todos h4 { margin: 0 0 6px; font-size: 14px; color: #8a5a12; }
.vhp-todo { font-size: 12px; line-height: 1.7; margin: 4px 0; background: #fdf6e7; border: 1px solid #e6c98f; border-radius: 8px; padding: 8px 10px; }
@media (max-width: 1100px) {
  .vhp-ev-row { grid-template-columns: 120px 90px 80px 1fr; }
  .vhp-result, .vhp-ws { grid-column: 2 / -1; }
}
</style>
