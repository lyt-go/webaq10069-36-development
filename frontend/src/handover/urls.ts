import type { Dispatch, ReleaseDef } from './types'

/** 构造带交接上下文的真实发布页 URL（查询参数会被发布页 reporter 读取并写入证据）。 */
export function buildReleasePageUrl(
  release: ReleaseDef,
  target: 'workbench' | 'album',
  workstationId: string,
  extra: Record<string, string> = {},
): string {
  const page = target === 'workbench' ? release.stages['workbench-open'].page : release.stages['album-open'].page
  const params = new URLSearchParams({
    ho: release.handoverNo,
    rel: release.releaseId,
    ws: workstationId,
    ...extra,
  })
  return `${page}?${params.toString()}`
}

/** 从某次派发打开对应发布图册/工作台，带上派发与许可资格参数。 */
export function buildDispatchPageUrl(
  dispatch: Dispatch,
  release: ReleaseDef,
  target: 'workbench' | 'album',
  workstationId: string,
  licenseId?: string,
): string {
  const extra: Record<string, string> = { dsp: dispatch.id }
  if (licenseId) extra.lic = licenseId
  return buildReleasePageUrl(release, target, workstationId, extra)
}

/** 找到派发选择中与阶段范围对应的许可 id。 */
export function licenseIdForScope(dispatch: Dispatch, scope: 'workbench' | 'album'): string | undefined {
  // 许可 id 命名约定 LIC-<交接号>-<OLD|NEW>-<WB|ALBUM>；选择里直接存了 id 列表，
  // 这里按 scope 后缀匹配，避免组件层再查状态。
  const suffix = scope === 'workbench' ? '-WB' : '-ALBUM'
  return dispatch.selection.licenseIds.find((id) => id.endsWith(suffix))
}
