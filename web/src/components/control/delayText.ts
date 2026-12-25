// Số trễ của từng thiết bị xem live (Daniel chốt 25/12): số ms có màu, nhìn lướt là biết máy nào chậm.
import type { GoLiveResult } from '@shared/protocol'
import type { Tone } from './tone'

/** Dưới mức này là sát hiện tại (kiểu xem nhanh: 0,2–0,5 giây); nút "Tất cả về hiện tại" cũng bỏ qua (server NEAR_LIVE_MS). */
const NEAR_MS = 1_000
const LATE_MS = 3_000

/** null = máy không đo được (TV tự phát bằng trình phát riêng), hoặc vừa vào chưa kịp đo. */
export function describeDelay(delayMs: number | null | undefined): { tone: Tone; text: string } {
  if (delayMs === null || delayMs === undefined) return { tone: 'off', text: 'chưa đo được trễ' }
  const tone = delayMs < NEAR_MS ? 'ok' : delayMs < LATE_MS ? 'warn' : 'live'
  return { tone, text: `${delayMs.toLocaleString('vi-VN')} ms` }
}

/** Câu báo sau khi bấm "Tất cả về hiện tại". */
export function describeGoLive({ sent, kept }: GoLiveResult): string {
  if (sent === 0) return 'Mọi thiết bị đều đang sát hiện tại'
  return `Đã cho ${sent} thiết bị về hiện tại${kept > 0 ? `, ${kept} thiết bị khác đang sát hiện tại` : ''}`
}
