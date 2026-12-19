// Chỉ nhận ảnh FreeShow theo "đợt": FreeShow tắt tăng tốc phần cứng thì gửi ảnh liên tục (~16 ảnh/giây, đo 19/12).
// Qua wifi lượng ảnh đó làm nghẽn, tin đổi slide tới chậm cả chục giây (Daniel thử 19/12).
// Nên: đăng ký nhận ảnh khi slide đổi, giữ FRAME_BURST_MS (đủ cho hiệu ứng chuyển ~1 giây) rồi huỷ;
// cứ FRAME_REFRESH_MS lấy lại 1 đợt để bắt thay đổi không kèm tin đổi slide (nền video, ảnh nền).

export const FRAME_KEEPALIVE_MS = 3000
export const FRAME_BURST_MS = 2500
export const FRAME_REFRESH_MS = 10_000

export interface FrameBurstDeps {
  subscribe: () => void
  unsubscribe: () => void
  /** Hết đợt: báo ngay ảnh mới nhất đang giữ. */
  flush: () => void
}

export function createFrameBurst({ subscribe, unsubscribe, flush }: FrameBurstDeps) {
  let on = false
  let subscribed = false
  let keepalive: NodeJS.Timeout | null = null
  let burstEnd: NodeJS.Timeout | null = null
  let refresh: NodeJS.Timeout | null = null

  function end(): void {
    if (burstEnd) clearTimeout(burstEnd)
    burstEnd = null
    if (!subscribed) return
    subscribed = false
    if (keepalive) clearInterval(keepalive)
    keepalive = null
    flush()
    unsubscribe()
  }

  function begin(): void {
    if (!on) return
    if (!subscribed) {
      subscribed = true
      subscribe()
      keepalive = setInterval(subscribe, FRAME_KEEPALIVE_MS)
    }
    if (burstEnd) clearTimeout(burstEnd)
    burstEnd = setTimeout(end, FRAME_BURST_MS)
  }

  return {
    start(): void {
      if (on) return
      on = true
      begin()
      refresh = setInterval(begin, FRAME_REFRESH_MS)
    },
    stop(): void {
      on = false
      if (refresh) clearInterval(refresh)
      refresh = null
      end()
    },
    /** Slide mới: nhận ảnh thêm 1 đợt (đang trong đợt thì kéo dài). */
    slideChanged: begin,
  }
}
