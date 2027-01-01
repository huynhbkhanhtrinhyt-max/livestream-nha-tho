// Biến những gì người dùng sửa trong hộp Cài đặt thành PUT /api/settings (chỉ gửi phần đã đổi).
import type { RestreamTarget, SettingsPatch, SettingsView, SlideStyle, TransitionKind } from '@shared/protocol'
import { isServerUrl, parsePastedKey, streamKeyProblem } from '@/lib/streamKeyInput'
import type { KeyDraft } from './StreamKeyField'

export interface SettingsDraft {
  facebook: KeyDraft
  youtube: KeyDraft
  obsPassword: string
  /** Bấm "Tự lấy từ OBS": xoá mật khẩu đã nhập trên web. */
  obsPasswordClear: boolean
  transition: TransitionKind
  autoOpenObs: boolean
  lightVideos: boolean
  slideStyle: SlideStyle
}

export function draftFrom(view: SettingsView): SettingsDraft {
  return {
    facebook: { key: '', server: view.facebook.server, clear: false },
    youtube: { key: '', server: view.youtube.server, clear: false },
    obsPassword: '',
    obsPasswordClear: false,
    transition: view.transition,
    autoOpenObs: view.autoOpenObs,
    lightVideos: view.lightVideos,
    slideStyle: view.slideStyle,
  }
}

const NAME: Record<RestreamTarget, string> = { facebook: 'Facebook', youtube: 'YouTube' }

/** Trả patch, hoặc câu báo lỗi tiếng Việt nếu có ô điền sai. */
export function buildPatch(view: SettingsView, draft: SettingsDraft): { patch: SettingsPatch } | { error: string } {
  const patch: SettingsPatch = {}
  for (const target of ['youtube', 'facebook'] as RestreamTarget[]) {
    const d = draft[target]
    const change: NonNullable<SettingsPatch[RestreamTarget]> = {}
    if (d.clear) change.key = null
    else if (d.key.trim()) {
      const pasted = parsePastedKey(d.key)
      const problem = streamKeyProblem(pasted.key)
      if (problem) return { error: `${NAME[target]}: ${problem}` }
      change.key = pasted.key
      if (pasted.server) change.server = pasted.server
    }
    const server = d.server.trim()
    if (!change.server && server !== view[target].server) {
      if (!isServerUrl(server)) {
        return { error: `${NAME[target]}: ô Máy chủ chỉ ghi địa chỉ (vd rtmp://a.rtmp.youtube.com/live2), stream key dán ở ô trên` }
      }
      change.server = server
    }
    if (Object.keys(change).length > 0) patch[target] = change
  }
  if (draft.obsPasswordClear) patch.obsPassword = null
  else if (draft.obsPassword) patch.obsPassword = draft.obsPassword
  if (draft.transition !== view.transition) patch.transition = draft.transition
  if (draft.autoOpenObs !== view.autoOpenObs) patch.autoOpenObs = draft.autoOpenObs
  if (draft.lightVideos !== view.lightVideos) patch.lightVideos = draft.lightVideos
  if (draft.slideStyle !== view.slideStyle) patch.slideStyle = draft.slideStyle
  return { patch }
}
