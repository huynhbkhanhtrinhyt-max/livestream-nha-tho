// Dòng báo dưới khung hình live: mất kết nối / kết nối kém giữa OBS và máy chủ hình, hình giật vì máy chính quá tải (hàm
// thuần để test được).
import type { ObsState, StreamLag, StreamStats } from '@shared/protocol'
import { NO_SIGNAL_AFTER_MS } from './broadcastView'
import type { ConnectionTone } from './ConnectionNote'

/** Hình ngưng về máy chủ liên tục chừng này mới báo (tránh báo vì một nhịp chập chờn). */
export const STREAM_LOST_AFTER_MS = 5_000

export interface StreamNote {
  tone: ConnectionTone
  text: string
  /** Hiện nút "Giảm camera xuống 30". */
  canLighten?: boolean
}

/** Hình live giật ngay từ máy chính (Daniel chốt 23/12): nói rõ vì sao + việc cần làm. */
export function describeLag(lag: StreamLag): StreamNote {
  const camera = lag.heavyCameras[0]
  if (camera) {
    return { tone: 'weak', text: `Hình đang giật: máy chính xử lý không kịp. Camera "${camera.name}" đang đặt ${camera.detail}.`, canLighten: true }
  }
  if (lag.obsFps !== null && lag.obsFps > 30) {
    return {
      tone: 'weak',
      text: `Hình đang giật: máy chính xử lý không kịp vì OBS đặt ${lag.obsFps} hình/giây. Lúc nghỉ: DỪNG PHÁT, trong OBS mở Settings (Cài đặt) → Video → FPS chọn 30.`,
    }
  }
  return { tone: 'weak', text: 'Hình đang giật: máy chính xử lý không kịp. Tắt bớt chương trình đang mở trên máy chính (trình duyệt, phần mềm sửa video…).' }
}

/** Đang phát mà hình không tới máy chủ: điều kiện để bắt đầu đếm `STREAM_LOST_AFTER_MS`. */
export function isStreamDropped(obs: ObsState, stream: StreamStats): boolean {
  return obs.status === 'ready' && obs.streaming && !stream.online
}

/**
 * `lostLongEnough` = `isStreamDropped` đã đúng liên tục 5 giây. Mới bấm phát thì để khối trạng thái ở trên
 * ("Đang kết nối…") lo trong 12 giây đầu, tránh báo lỗi khi hình chỉ đang lên.
 */
export function describeStreamNote(obs: ObsState, stream: StreamStats, lostLongEnough: boolean, now: number): StreamNote | null {
  if (isStreamDropped(obs, stream)) {
    const connecting = obs.startedAt !== null && now - obs.startedAt < NO_SIGNAL_AFTER_MS
    if (!lostLongEnough || connecting) return null
    if (!stream.mediamtxUp) {
      return { tone: 'lost', text: 'Mất kết nối: máy chủ hình đã dừng. Bấm DỪNG PHÁT, rồi tắt hệ thống live và bật lại.' }
    }
    return {
      tone: 'lost',
      text: 'Mất kết nối: OBS đang phát nhưng máy chủ chưa nhận được hình. Bấm DỪNG PHÁT rồi BẮT ĐẦU PHÁT lại.',
    }
  }
  if (stream.online && stream.lag) return describeLag(stream.lag)
  if (stream.online && stream.weak) {
    return { tone: 'weak', text: 'Kết nối kém: hình từ OBS về bị giật. Tắt bớt chương trình nặng trên máy live.' }
  }
  return null
}
