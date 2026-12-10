// 新发布 · 工作台首开取得的应用脚本（按 new.package-lock.json 构建）
const BUILD_TAG = 'NEW-LOCK-VUE-3.5.13'
const RELEASE_ID = 'rel-new-lock-3.5.13'
const LOCK_FILE = 'new.package-lock.json'
const LOCKED_DEPS = { vue: '3.5.13' }

window.__RELEASE_BUILD__ = {
  releaseId: RELEASE_ID,
  buildTag: BUILD_TAG,
  lockFile: LOCK_FILE,
  lockedDependencies: LOCKED_DEPS,
  stage: 'workbench-open',
  script: '/releases/new/app.js',
}

const marker = document.querySelector('#app-marker')
if (marker) {
  marker.textContent = `应用脚本 app.js 已执行：${BUILD_TAG}，锁定依赖 vue@${LOCKED_DEPS.vue}（${LOCK_FILE}）`
  marker.setAttribute('data-arrived', 'true')
  marker.setAttribute('data-build-tag', BUILD_TAG)
}

if (window.__HO_REPORTER__) {
  window.__HO_REPORTER__.arrived('workbench-open', {
    url: '/releases/new/app.js',
    scriptName: 'app.js',
    role: 'workbench-app',
    buildTag: BUILD_TAG,
    releaseId: RELEASE_ID,
  })
}
