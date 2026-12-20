// Biến những gì người dùng sửa trong hộp Cài đặt thành PUT /api/settings (chỉ gửi phần đã đổi).
import { WINDOWS_FOLDER_PATTERN, type RestreamTarget, type SettingsPatch, type SettingsView } from '@shared/protocol'
import { isServerUrl, parsePastedKey, streamKeyProblem } from '@/lib/streamKeyInput'
import type { KeyDraft } from './StreamKeyField'

export interface SettingsDraft {
  facebook: KeyDraft
  youtube: KeyDraft
  obsPassword: string
  /** Bấm "Tự lấy từ OBS": xoá mật khẩu đã nhập trên web. */
  obsPasswordClear: boolean
  /** Nơi lưu bản ghi hình; '' = hỏi mỗi lần dừng ghi. */
  recordFolder: string
}

export function draftFrom(view: SettingsView): SettingsDraft {
  return {
    facebook: { key: '', server: view.facebook.server, clear: false },
    youtube: { key: '', server: view.youtube.server, clear: false },
    obsPassword: '',
    obsPasswordClear: false,
    recordFolder: view.recordFolder,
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
  const folder = draft.recordFolder.trim()
  if (folder !== view.recordFolder) {
    if (folder && !WINDOWS_FOLDER_PATTERN.test(folder)) return { error: 'Nơi lưu bản ghi: ghi đường dẫn thư mục trên máy chính, vd D:\\Video' }
    patch.recordFolder = folder || null
  }
  if (draft.obsPasswordClear) patch.obsPassword = null
  else if (draft.obsPassword) patch.obsPassword = draft.obsPassword
  return { patch }
}
