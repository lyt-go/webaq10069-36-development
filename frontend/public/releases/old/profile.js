// 旧发布 · 点击沿线后才取得的剖面脚本（按 old.package-lock.json 构建）
const BUILD_TAG = 'OLD-LOCK-VUE-3.4.21'

window.__HO_PROFILE_BUILD__ = BUILD_TAG
window.__RELEASE_BUILD__ = Object.assign(window.__RELEASE_BUILD__ || {}, {
  stage: 'route-click',
  profileScript: '/releases/old/profile.js',
  profileBuildTag: BUILD_TAG,
})

// 北岭步道三段观察路线（业务数据不随依赖切换改变；改变的是构建所用锁依赖标记）。
const segments = [
  ['北坡', 116, 238],
  ['山脊', 238, 351],
  ['东谷', 351, 127],
]

export function renderProfile(container) {
  const list = document.createElement('ol')
  list.setAttribute('data-testid', 'profile-segment-list')
  for (const [name, start, finish] of segments) {
    const row = document.createElement('li')
    row.textContent = `${name}：${start} 至 ${finish} 米`
    row.setAttribute('data-segment', name)
    list.append(row)
  }
  const tag = document.createElement('div')
  tag.className = 'profile-tag'
  tag.setAttribute('data-testid', 'profile-build-tag')
  tag.setAttribute('data-build-tag', BUILD_TAG)
  tag.textContent = `剖面脚本 ${BUILD_TAG} · old.package-lock.json · vue@3.4.21`
  container.replaceChildren(list, tag)
}
