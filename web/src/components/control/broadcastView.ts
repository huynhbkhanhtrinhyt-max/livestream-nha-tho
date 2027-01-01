import type { ObsState, StreamStats } from '@shared/protocol'
import { LAUNCHER_NAME } from '@/config'
import type { Tone } from './tone'

/** OBS đã phát mà sau chừng này máy chủ vẫn chưa nhận được hình thì báo lỗi cho người vận hành. */
export const NO_SIGNAL_AFTER_MS = 12_000

/**
 * Nút lớn của khối trạng thái: mở OBS, đang mở, thử nối lại, bắt đầu phát, dừng phát. `open-start`: [Mở OBS] + [MỞ OBS VÀ PHÁT] khi tắt công tắc "Tự
 * mở OBS"; `install`: máy chưa cài OBS · `reopen`: OBS bị treo, tắt hẳn rồi mở lại (1/1/2027) · `cancel`: đang chờ OBS mở để tự phát, bấm Huỷ được (29/12).
 */
export type BroadcastAction = 'launch' | 'launching' | 'retry' | 'start' | 'stop' | 'open-start' | 'cancel' | 'install' | 'reopen'

export interface BroadcastView {
  tone: Tone
  title: string
  /** Câu giải thích / việc cần làm (không hiện khi đang phát, lúc đó hiện chất lượng hình). */
  detail: string
  live: boolean
  /** Đang chờ một việc tự xong (mở OBS, đang kết nối): hiện vòng xoay thay cho chấm màu. */
  waiting: boolean
  action: BroadcastAction
  actionDisabled: boolean
  /** Câu cảnh báo thêm lúc đang phát. */
  warning?: string
}

const MEDIAMTX_DOWN_HINT = `Tắt hệ thống live (nút ☰ góc trên) rồi bấm đúp biểu tượng "${LAUNCHER_NAME}" để bật lại.`

/** Đổi trạng thái OBS + máy chủ hình thành chữ đời thường và nút cần bấm. Hàm thuần để test được. */
export function describeBroadcast(obs: ObsState, stream: StreamStats, now: number, autoOpenObs = true): BroadcastView {
  const base = { live: false, waiting: false, actionDisabled: false }

  if (obs.autoStart && !obs.streaming) {
    return { ...base, tone: 'warn', title: 'Đang mở OBS, xong sẽ tự phát…', detail: 'Khoảng 15 giây. Đổi ý thì bấm Huỷ.', waiting: true, action: 'cancel' }
  }
  if (obs.status === 'off' && !obs.installed) {
    return { ...base, tone: 'off', title: 'Máy chưa cài OBS', detail: 'Vẫn chiếu slide được bình thường. Muốn phát live thì cài OBS.', action: 'install' }
  }
  if (obs.status === 'off' && !autoOpenObs) {
    return { ...base, tone: 'off', title: 'Đang chỉ chiếu slide, OBS chưa mở', detail: 'Cần chọn camera, thử tiếng trước thì bấm Mở OBS', action: 'open-start' }
  }

  if (obs.status === 'off') {
    return { ...base, tone: 'off', title: 'OBS chưa mở', detail: 'Bấm "Mở OBS" rồi chờ khoảng 10 giây', action: 'launch' }
  }
  if (obs.status === 'starting') {
    return {
      ...base,
      tone: 'warn',
      title: 'Đang mở OBS…',
      detail: 'Chờ khoảng 10 giây, không cần bấm gì',
      waiting: true,
      action: 'launching',
      actionDisabled: true,
    }
  }
  if (obs.status === 'error' && obs.hung) {
    return { ...base, tone: 'live', title: 'OBS không trả lời', detail: 'OBS bị treo. Slide vẫn chiếu bình thường. Bấm Mở lại OBS rồi chờ khoảng 15 giây.', action: 'reopen' }
  }
  if (obs.status === 'error') {
    const reason = obs.problem ?? 'OBS đang mở nhưng phần mềm chưa điều khiển được.'
    return {
      ...base,
      tone: 'live',
      title: 'Không kết nối được OBS',
      detail: `${reason} Bấm "Thử kết nối lại"; vẫn lỗi thì nhờ người kỹ thuật (anh Daniel).`,
      action: 'retry',
    }
  }

  if (obs.streaming) {
    if (stream.online) return { ...base, tone: 'live', title: 'ĐANG PHÁT SÓNG', detail: '', live: true, action: 'stop', ...(obs.hung && { warning: 'OBS không trả lời lệnh. Hình vẫn đang phát thì cứ để yên, xong lễ hãy mở lại OBS.' }) }
    if (!stream.mediamtxUp) {
      return { ...base, tone: 'live', title: 'Máy chủ hình chưa chạy', detail: `TV không xem được. Bấm DỪNG PHÁT. ${MEDIAMTX_DOWN_HINT}`, action: 'stop' }
    }
    const elapsed = obs.startedAt === null ? 0 : now - obs.startedAt
    if (elapsed >= NO_SIGNAL_AFTER_MS) {
      return {
        ...base,
        tone: 'live',
        title: 'Máy chủ chưa nhận được hình',
        detail:
          'OBS đang phát nhưng hình chưa tới máy chủ. Bấm DỪNG PHÁT rồi BẮT ĐẦU PHÁT lại; vẫn lỗi thì nhờ người kỹ thuật kiểm tra mục Stream trong OBS.',
        action: 'stop',
      }
    }
    return { ...base, tone: 'warn', title: 'Đang kết nối…', detail: 'Chờ vài giây để TV các tầng nhận hình', waiting: true, action: 'stop' }
  }

  if (!stream.mediamtxUp) {
    return { ...base, tone: 'live', title: 'Máy chủ hình chưa chạy', detail: `TV sẽ không xem được. ${MEDIAMTX_DOWN_HINT}`, action: 'start', actionDisabled: true }
  }
  return { ...base, tone: 'off', title: 'Chưa phát sóng', detail: 'OBS đã sẵn sàng · TV các tầng đang hiện màn hình chờ', action: 'start' }
}
