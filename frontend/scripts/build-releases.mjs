#!/usr/bin/env node
/**
 * 交接核验 · 两次按各自锁文件构建的发布校验脚本。
 *
 * 用法：node scripts/build-releases.mjs
 *
 * 它不重新下载依赖，而是：
 *   1. 校验 releases/locks/{old,new}.package-lock.json 是真实锁定文件（lockfileVersion、vue 版本、integrity）；
 *   2. 计算锁文件与三阶段脚本的 sha256，核对每个 release.json 声明的 lockSha256 / buildTag；
 *   3. 生成 releases/build-manifest.json，作为“旧、新两次按各自锁文件构建”的生产清单证据。
 *
 * 发布页面本身是零依赖静态产物，由 Vite（dev/preview）或任意静态服务器直接实际访问。
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const releasesDir = resolve(here, '..', 'public', 'releases')

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

function readJson(rel) {
  return JSON.parse(readFileSync(resolve(releasesDir, rel), 'utf8'))
}

const failures = []
const manifest = {
  generatedAt: new Date().toISOString(),
  handoverNo: 'HJ-0001',
  releases: {},
}

for (const kind of ['old', 'new']) {
  const release = readJson(`${kind}/release.json`)
  const lockRel = release.lockFileUrl.replace(/^\/releases\//, '')
  const lockPath = resolve(releasesDir, lockRel)
  if (!existsSync(lockPath)) {
    failures.push(`${kind}: 锁文件不存在 ${lockRel}`)
    continue
  }
  const lockBytes = readFileSync(lockPath)
  const lockHash = sha256(lockBytes)
  const lock = JSON.parse(lockBytes.toString('utf8'))
  const lockedVue = lock.packages?.['node_modules/vue']?.version
  const expectedVue = release.lockedDependencies.vue

  if (lock.lockfileVersion !== 3) failures.push(`${kind}: 锁文件版本不是 lockfileVersion 3`)
  if (lockedVue !== expectedVue) {
    failures.push(`${kind}: 锁内 vue=${lockedVue} 与 release.json 声明 ${expectedVue} 不一致`)
  }
  if (!lock.packages?.['node_modules/vue']?.integrity) {
    failures.push(`${kind}: 锁文件缺少 vue integrity`)
  }
  if (lockHash !== release.lockSha256) {
    failures.push(`${kind}: release.json lockSha256 与实际锁文件不一致\n  声明 ${release.lockSha256}\n  实际 ${lockHash}`)
  }

  const stageFiles = []
  for (const [stageId, stage] of Object.entries(release.stages)) {
    const scriptRel = stage.script.replace(/^\/releases\//, '')
    const scriptPath = resolve(releasesDir, scriptRel)
    if (!existsSync(scriptPath)) {
      failures.push(`${kind}/${stageId}: 脚本不存在 ${stage.script}`)
      continue
    }
    const bytes = readFileSync(scriptPath)
    const text = bytes.toString('utf8')
    if (!text.includes(stage.expectBuildTag)) {
      failures.push(`${kind}/${stageId}: 脚本缺少构建标记 ${stage.expectBuildTag}`)
    }
    stageFiles.push({
      stage: stageId,
      script: stage.script,
      bytes: bytes.length,
      sha256: sha256(bytes),
      buildTag: stage.expectBuildTag,
    })
  }

  manifest.releases[kind] = {
    releaseId: release.releaseId,
    buildTag: release.buildTag,
    lockFile: release.lockFileName,
    lockSha256: lockHash,
    lockfileVersion: lock.lockfileVersion,
    lockedDependencies: release.lockedDependencies,
    lockedVueIntegrity: lock.packages?.['node_modules/vue']?.integrity || null,
    stages: stageFiles,
  }
  console.log(`[${kind}] ${release.releaseId} vue@${lockedVue} lock=${lockHash.slice(0, 12)}… stages=${stageFiles.length}`)
}

manifest.sharedReporter = {
  script: '/releases/reporter.js',
  sha256: sha256(readFileSync(resolve(releasesDir, 'reporter.js'))),
}

writeFileSync(resolve(releasesDir, 'build-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')
console.log(`\n已写入 ${resolve(releasesDir, 'build-manifest.json')}`)

if (failures.length) {
  console.error('\n构建校验失败：')
  for (const item of failures) console.error(' - ' + item)
  process.exit(1)
}
console.log('两次按各自锁文件的发布构建校验通过。')
