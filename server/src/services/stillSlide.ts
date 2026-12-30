// Slide PowerPoint trên máy chiếu đã đứng yên bao lâu (30/12): mở sẵn bài khác làm PowerPoint đứng lại một nhịp, chỉ làm khi slide không còn chạy hiệu ứng và người
// chiếu không đang bấm qua slide.
export const STILL_MS = 4_000

export function createStillSlide(getKey: () => string, now: () => number = Date.now) {
  let key = getKey()
  let since = now()
  const check = (): void => {
    const next = getKey()
    if (next === key) return
    key = next
    since = now()
  }
  return {
    /** Gọi mỗi khi slide có thể vừa đổi. */
    check,
    isStill(): boolean {
      check()
      return now() - since >= STILL_MS
    },
  }
}
