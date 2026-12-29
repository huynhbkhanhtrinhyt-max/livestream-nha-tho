// Xem lại cách xếp màn hình cho kiểu "Máy này" (tách khỏi localSlides.ts 29/12): đều đặn mỗi vài giây, và ngay lúc Windows báo vừa cắm / rút dây HDMI.

/** Cắm / rút máy chiếu, mở FreeShow giữa chừng: xem lại mỗi chừng này. */
export const WATCH_MS = 5_000
/** Windows báo trước, OBS thấy màn hình mới chậm hơn một chút: xem lại thêm mấy lần. */
export const AGAIN_MS = [500, 1_500, 3_000]

export function createScreenWatch(check: () => Promise<void>) {
  let timer: NodeJS.Timeout | null = null
  let again: NodeJS.Timeout[] = []

  return {
    start(): void {
      timer ??= setInterval(() => void check(), WATCH_MS)
    },
    /** Vừa cắm / rút: khỏi chờ lượt sau. */
    now(): void {
      if (!timer) return
      again.forEach(clearTimeout)
      again = AGAIN_MS.map((ms) => setTimeout(() => void check(), ms))
      void check()
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
      again.forEach(clearTimeout)
      again = []
    },
  }
}
