// 新发布 · 图册首开取得的图册脚本（按 new.package-lock.json 构建）
const BUILD_TAG = 'NEW-LOCK-VUE-3.5.13'

window.__RELEASE_BUILD__ = {
  releaseId: 'rel-new-lock-3.5.13',
  buildTag: BUILD_TAG,
  lockFile: 'new.package-lock.json',
  lockedDependencies: { vue: '3.5.13' },
  stage: 'album-open',
  script: '/releases/new/desk.js',
}

if (window.__HO_REPORTER__) {
  window.__HO_REPORTER__.arrived('album-open', {
    url: '/releases/new/desk.js',
    scriptName: 'desk.js',
    role: 'album',
    buildTag: BUILD_TAG,
    releaseId: 'rel-new-lock-3.5.13',
  })
}

const button = document.querySelector('#open')
const panel = document.querySelector('#profile')

button.addEventListener('click', async () => {
  if (button.disabled) return
  button.disabled = true
  button.textContent = '剖面加载中…'
  try {
    const module = await window.__HO_REPORTER__.loadDynamicStage(
      'route-click',
      '/releases/new/profile.js',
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
