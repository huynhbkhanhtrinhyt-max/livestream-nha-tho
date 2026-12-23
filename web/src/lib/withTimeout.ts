// Đặt hạn chờ cho 1 lần gọi máy chủ. Wifi rớt đúng lúc đang chờ trả lời thì trình duyệt treo `fetch` tới vài phút: máy xem và điện
// thoại làm camera kẹt "Đang kết nối…" mà không thử lại (sửa 24/12). Không dùng AbortSignal.timeout vì TV cũ không có.

/** Chờ máy chủ hình trả lời: dài hơn 10 giây máy chủ chờ bản nhẹ 480p khởi động (`runOnDemandStartTimeout`). */
export const OFFER_MAX_MS = 15_000

export async function withTimeout<T>(ms: number, task: (signal: AbortSignal | undefined) => Promise<T>): Promise<T> {
  const controller = typeof AbortController === 'undefined' ? null : new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const tooLong = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Máy chủ không trả lời'))
      controller?.abort()
    }, ms)
  })
  try {
    return await Promise.race([task(controller?.signal), tooLong])
  } finally {
    clearTimeout(timer)
  }
}
