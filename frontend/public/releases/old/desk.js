// 旧发布 · 图册首开取得的图册脚本（按 old.package-lock.json 构建）
const BUILD_TAG = 'OLD-LOCK-VUE-3.4.21'

window.__RELEASE_BUILD__ = {
  releaseId: 'rel-old-lock-3.4.21',
  buildTag: BUILD_TAG,
  lockFile: 'old.package-lock.json',
  lockedDependencies: { vue: '3.4.21' },
  stage: 'album-open',
  script: '/releases/old/desk.js',
}

// 图册脚本本身已到达执行：记录“图册首开”阶段的真实到达证据。
if (window.__HO_REPORTER__) {
  window.__HO_REPORTER__.arrived('album-open', {
    url: '/releases/old/desk.js',
    scriptName: 'desk.js',
    role: 'album',
    buildTag: BUILD_TAG,
    releaseId: 'rel-old-lock-3.4.21',
  })
}

const button = document.querySelector('#open')
const panel = document.querySelector('#profile')

button.addEventListener('click', async () => {
  if (button.disabled) return
  button.disabled = true
  button.textContent = '剖面加载中…'
  try {
    // 点击沿线才动态取得剖面脚本；start 事件在 import 发出前同步落账。
    const module = await window.__HO_REPORTER__.loadDynamicStage(
      'route-click',
      '/releases/old/profile.js',
      () => import('./profile.js'),
      () => window.__HO_PROFILE_BUILD__ || null,
    )
    module.renderProfile(panel)
  } catch (error) {
    panel.innerHTML = '<p class="error-text" data-testid="profile-error">剖面脚本加载中断：' +
      String(error && error.message ? error.message : error) + '</p>'
  } finally {
    button.disabled = false
    button.textContent = '查看沿线剖面'
  }
})
