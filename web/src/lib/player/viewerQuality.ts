import type { ViewerQuality } from '@shared/protocol'
import type { PlayerStats } from './types'

/** Số lần đo xấu liên tiếp mới báo "Kết nối kém", số lần tốt liên tiếp mới hết (đo mỗi giây, đỡ nhấp nháy). */
export const BAD_SAMPLES_TO_WEAK = 3
export const GOOD_SAMPLES_TO_CLEAR = 5

const isBad = (stats: PlayerStats) => stats.network === 'poor' || stats.video === 'poor'

/** Máy xem tự chấm đường truyền để trang điều khiển hiện "Kết nối kém" cạnh tên máy. */
export function createQualityTracker() {
  let quality: ViewerQuality = 'good'
  let bad = 0
  let good = 0
  return {
    /** Nhận 1 lần đo, trả về đánh giá hiện tại. */
    push(stats: PlayerStats): ViewerQuality {
      if (isBad(stats)) {
        bad += 1
        good = 0
        if (bad >= BAD_SAMPLES_TO_WEAK) quality = 'weak'
      } else {
        good += 1
        bad = 0
        if (good >= GOOD_SAMPLES_TO_CLEAR) quality = 'good'
      }
      return quality
    },
  }
}
