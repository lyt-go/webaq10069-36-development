/*!
 * 交接核验 · 发布页真实脚本探针（零依赖）
 *
 * 每个生产发布页面（工作台 / 图册 / 沿线剖面）都加载本文件。
 * 它只记录浏览器里真实发生的脚本请求生命周期：
 *   access-started  —— 脚本请求已经发出（调用 import / 插入 script 之前同步落账）
 *   script-arrived  —— 脚本响应真正到达并执行/渲染
 *   request-interrupted —— 请求失败、被中断或加载异常
 *
 * 事件同时写入：
 *   1. 本工作位浏览器 localStorage（chunk-station:handover-ingest-v1）
 *   2. 同源交接 API（/api/handover/events），供跨工作位的供应商库/入口清单复查
 * 事件只追加、不修改，任何后续核对都不得覆盖原始记录。
 */
(function () {
  'use strict'

  var EVENT_KEY = 'chunk-station:handover-ingest-v1'
  var WS_KEY = 'chunk-station:workstation-id'
  var API_EVENTS = '/api/handover/events'

  function randomId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
  }

  function nowIso() {
    return new Date().toISOString()
  }

  function readJson(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key)
      return raw ? JSON.parse(raw) : fallback
    } catch (err) {
      return fallback
    }
  }

  function writeJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch (err) {
      /* 存储不可用时仍尝试上报 API */
    }
  }

  var params = new URLSearchParams(window.location.search)
  var htmlRelease = document.documentElement && document.documentElement.getAttribute('data-release')

  // 工作位身份：优先链接参数（从交接台带资格打开），其次本浏览器持久身份，
  // 都没有时视为一台从未接收过旧许可信号的匿名新工作位。
  var workstationId =
    params.get('ws') ||
    window.localStorage.getItem(WS_KEY) ||
    'WS-GUEST-' + Math.random().toString(16).slice(2, 10).toUpperCase()
  try {
    window.localStorage.setItem(WS_KEY, workstationId)
  } catch (err) {}

  var context = {
    handoverNo: params.get('ho') || 'HJ-0001',
    releaseId: params.get('rel') || htmlRelease || 'rel-old',
    workstationId: workstationId,
    dispatchId: params.get('dsp') || null,
    licenseId: params.get('lic') || null,
    pageUrl: window.location.href,
  }

  // 同一页面内按阶段记住最近一次 start 的 attemptId，
  // 让后续 arrived/failed 即使不显式传 attemptId 也能与请求发出事件串联。
  var lastAttemptByStage = {}

  function appendLocal(event) {
    var list = readJson(EVENT_KEY, [])
    if (!Array.isArray(list)) list = []
    list.push(event)
    writeJson(EVENT_KEY, list)
    // 同浏览器其它标签页（交接台）即时刷新
    try {
      window.dispatchEvent(new CustomEvent('chunk-handover-event', { detail: event }))
    } catch (err) {}
    try {
      if (window.BroadcastChannel) {
        if (!reporterChannel) reporterChannel = new BroadcastChannel('chunk-station-handover')
        reporterChannel.postMessage({ type: 'event', event: event })
      }
    } catch (err) {}
  }

  var reporterChannel = null

  function postRemote(event) {
    try {
      var payload = JSON.stringify(event)
      if (navigator.sendBeacon) {
        // sendBeacon 不能带自定义头，但本端点接受 text/plain 与 application/json
        var blob = new Blob([payload], { type: 'application/json' })
        navigator.sendBeacon(API_EVENTS, blob)
        return
      }
    } catch (err) {}
    try {
      fetch(API_EVENTS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
        keepalive: true,
      }).catch(function () {})
    } catch (err) {}
  }

  function emit(type, patch) {
    var event = Object.assign(
      {
        id: randomId('EVT'),
        type: type,
        at: nowIso(),
        handoverNo: context.handoverNo,
        releaseId: context.releaseId,
        workstationId: context.workstationId,
        dispatchId: context.dispatchId,
        licenseId: context.licenseId,
        source: 'release-page',
      },
      patch || {},
    )
    // 一次真实访问以 access-started 为根，后续到达/中断用同一个 attemptId 串联。
    if (type === 'access-started' && !event.attemptId) {
      event.attemptId = event.id.replace(/^EVT-/, 'ATT-')
    }
    appendLocal(event)
    postRemote(event)
    return event
  }

  function resourceTiming(url) {
    try {
      var absolute = new URL(url, window.location.href).href
      var entries = window.performance.getEntriesByName(absolute)
      var entry = entries && entries.length ? entries[entries.length - 1] : null
      if (!entry) return {}
      return {
        durationMs: Math.round(entry.duration || 0),
        transferSize: typeof entry.transferSize === 'number' ? entry.transferSize : null,
        encodedBodySize: typeof entry.encodedBodySize === 'number' ? entry.encodedBodySize : null,
      }
    } catch (err) {
      return {}
    }
  }

  var api = {
    version: '1.0.0',
    context: context,
    emit: emit,
    /** 记录某阶段脚本请求已发出（在真正 import/加载之前调用）。 */
    start: function (stage, patch) {
      var event = emit('access-started', Object.assign({ stage: stage, requestStartedAt: nowIso() }, patch || {}))
      lastAttemptByStage[stage] = event.attemptId || event.id
      return event
    },
    /** 记录某阶段脚本已真实到达。buildTag 由脚本自身盖章。 */
    arrived: function (stage, patch) {
      patch = patch || {}
      if (!patch.attemptId && lastAttemptByStage[stage]) patch.attemptId = lastAttemptByStage[stage]
      var timing = resourceTiming(patch.url)
      return emit(
        'script-arrived',
        Object.assign(
          { stage: stage, status: 200, settledAt: nowIso() },
          timing,
          patch,
        ),
      )
    },
    /** 记录请求中断/失败。 */
    failed: function (stage, reason, patch) {
      patch = patch || {}
      if (!patch.attemptId && lastAttemptByStage[stage]) patch.attemptId = lastAttemptByStage[stage]
      return emit(
        'request-interrupted',
        Object.assign({ stage: stage, reason: String(reason || 'unknown'), settledAt: nowIso() }, patch),
      )
    },
    /**
     * 用与原生动态 import 完全相同的方式加载剖面脚本，
     * 但在请求发出前后落账，保证“已发请求但响应未返回”可被核验。
     */
    loadDynamicStage: function (stage, url, importer, buildTagGetter) {
      var startEvent = api.start(stage, { url: url, scriptRole: 'profile' })
      var attemptId = startEvent.attemptId || startEvent.id
      var t0 = (window.performance && performance.now ? performance.now() : Date.now())
      return Promise.resolve()
        .then(function () {
          return importer()
        })
        .then(function (module) {
          var timing = resourceTiming(url)
          var buildTag = null
          try {
            buildTag = typeof buildTagGetter === 'function' ? buildTagGetter() : window.__HO_PROFILE_BUILD__ || null
          } catch (err) {
            buildTag = null
          }
          api.arrived(
            stage,
            Object.assign(
              {
                attemptId: attemptId,
                url: url,
                buildTag: buildTag,
                durationMs: Math.round((performance.now ? performance.now() : Date.now()) - t0),
              },
              timing,
            ),
          )
          return module
        })
        .catch(function (err) {
          api.failed(stage, err && err.message ? err.message : err, {
            attemptId: attemptId,
            url: url,
          })
          throw err
        })
    },
  }

  window.__HO_REPORTER__ = api
  try {
    window.dispatchEvent(new CustomEvent('chunk-handover-reporter-ready', { detail: api.context }))
  } catch (err) {}
})()
