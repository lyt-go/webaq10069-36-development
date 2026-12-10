// 旧发布 · 工作台首开取得的应用脚本（按 old.package-lock.json 构建）
const BUILD_TAG = 'OLD-LOCK-VUE-3.4.21'
const RELEASE_ID = 'rel-old-lock-3.4.21'
const LOCK_FILE = 'old.package-lock.json'
const LOCKED_DEPS = { vue: '3.4.21' }

window.__RELEASE_BUILD__ = {
  releaseId: RELEASE_ID,
  buildTag: BUILD_TAG,
  lockFile: LOCK_FILE,
  lockedDependencies: LOCKED_DEPS,
  stage: 'workbench-open',
  script: '/releases/old/app.js',
}

const marker = document.querySelector('#app-marker')
if (marker) {
  marker.textContent = `应用脚本 app.js 已执行：${BUILD_TAG}，锁定依赖 vue@${LOCKED_DEPS.vue}（${LOCK_FILE}）`
  marker.setAttribute('data-arrived', 'true')
  marker.setAttribute('data-build-tag', BUILD_TAG)
}

// 向交接台账记录“工作台首开 → 应用脚本实际到达”。
if (window.__HO_REPORTER__) {
  window.__HO_REPORTER__.arrived('workbench-open', {
    url: '/releases/old/app.js',
    scriptName: 'app.js',
    role: 'workbench-app',
    buildTag: BUILD_TAG,
    releaseId: RELEASE_ID,
  })
}
