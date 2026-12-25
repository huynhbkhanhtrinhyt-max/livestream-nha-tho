// Trả lời laptop PowerPoint sau mỗi lần gửi slide: người vận hành đang lấy gì từ laptop đó (Daniel chốt 24/12: cửa sổ trên
// laptop chỉ báo đã nối + hiện theo lựa chọn của người vận hành, không có nút chọn).
import type { LyricsSenderStatus, LyricsState } from '../../../../shared/protocol'
import { pptId } from './projectorRegistry'

export function senderStatus(state: Pick<LyricsState, 'activeId' | 'projectors' | 'source' | 'display'>, deviceName: string): LyricsSenderStatus {
  const id = pptId(deviceName)
  const mode = state.projectors.find((projector) => projector.id === id)?.settings.mode
  if (state.source === 'local' || state.activeId !== id || !mode) return { use: 'none', showing: false }
  if (state.source === 'hdmi') return { use: 'hdmi', showing: state.display !== null }
  return { use: mode, showing: mode !== 'off' && state.display !== null }
}
