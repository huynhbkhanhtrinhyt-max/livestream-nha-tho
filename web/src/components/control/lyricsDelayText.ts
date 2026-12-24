// Dòng báo "lời bài hát đang về chậm" dưới khung Xem live (hàm thuần để test được). Lý do do máy chính đoán theo số đo nên
// luôn ghi "Có thể do".
import { CAMERA_QUALITY_NAME, type LyricsDelay } from '@shared/protocol'
import type { ConnectionTone } from './ConnectionNote'

export interface LyricsDelayNoteText {
  tone: ConnectionTone
  title: string
  reason: string
  /** Chữ trên nút giảm độ nét điện thoại. */
  action: string | null
}

const WIFI_HINT = 'Có thể do wifi của máy đó yếu: cắm dây mạng, hoặc đưa máy lại gần cục phát wifi.'
const MAIN_PC_HINT = 'Có thể do máy chính đang quá tải: tắt bớt chương trình đang mở.'

export function describeLyricsDelay({ state, machine, cause, camera }: LyricsDelay): LyricsDelayNoteText {
  const onMainPc = cause === 'main-pc'
  if (state === 'lost') {
    return {
      tone: 'lost',
      title: `Không thấy máy trình chiếu ${machine} nên lời không lên hình.`,
      reason: onMainPc ? 'Mở lại FreeShow trên máy chính.' : 'Kiểm tra FreeShow trên máy đó còn mở và còn cùng wifi.',
      action: null,
    }
  }
  const title = state === 'slow' ? 'Lời bài hát đang về chậm.' : `Lời bài hát đang về chậm: máy ${machine} rớt kết nối liên tục.`
  if (camera) {
    return {
      tone: 'weak',
      title,
      reason: `Có thể do ${camera.name} đang gửi ${CAMERA_QUALITY_NAME[camera.quality]}, chiếm nhiều wifi.`,
      action: `Giảm ${camera.name} xuống ${CAMERA_QUALITY_NAME[camera.reduceTo]}`,
    }
  }
  return { tone: 'weak', title, reason: onMainPc ? MAIN_PC_HINT : WIFI_HINT, action: null }
}
