// Chụp màn hình trình chiếu FreeShow TỪNG TẤM bằng lệnh OUTPUT_FRAME (FreeShow 1.6.8 trả 1 ảnh PNG, chụp mất ~0,5 giây).
// Thay cho đăng ký nhận ảnh liên tục (STREAM_SUBSCRIBE): mỗi lần đăng ký lại, FreeShow hiện thông báo
// "Output screen capture enabled, this may cause performance issues" và chụp 20 ảnh/giây (Daniel gặp 20/12).
// Lệnh này không bật chế độ chụp liên tục nên không có thông báo. FreeShow bỏ qua lệnh tới sớm hơn 0,7 giây sau lệnh trước.

/**
 * Đổi slide: chờ hiệu ứng chuyển xong rồi mới chụp (FreeShow mặc định: chữ 0,5 giây, nền 0,8 giây). Chỉ chụp 1 tấm:
 * ảnh ~2 MB (đo 20/12, màn hình độ phân giải cao), chụp 2 tấm thì gấp đôi tải wifi.
 */
export const SNAPSHOT_SETTLE_MS = 1_000
/** Chụp lại định kỳ: nền video/ảnh nền đổi mà không có tin đổi slide, hoặc hiệu ứng chuyển dài hơn thường lệ. */
export const SNAPSHOT_REFRESH_MS = 10_000
/** Khoảng cách tối thiểu giữa 2 lệnh (FreeShow bỏ qua lệnh cách nhau < 0,7 giây). */
export const SNAPSHOT_MIN_GAP_MS = 1_000
/** Chưa nhận ảnh sau chừng này thì coi như lần đó hỏng (ảnh PNG ~2 MB qua wifi chậm vẫn kịp). */
export const SNAPSHOT_TIMEOUT_MS = 8_000
/** Hỏng liên tiếp chừng này lần: FreeShow không hỗ trợ (bản cũ, đang bật NDI…) → báo để quay về cách cũ. */
export const SNAPSHOT_MAX_MISSES = 2

export interface SnapshotDeps {
  /** Gửi lệnh OUTPUT_FRAME. */
  request: () => void
  /** FreeShow không trả lời nhiều lần liên tiếp. */
  onUnsupported: () => void
}

export function createSnapshots({ request, onUnsupported }: SnapshotDeps) {
  let on = false
  let wanted = false // cần chụp (thêm) 1 tấm khi được phép
  let inFlight = false // đã xin, chưa nhận ảnh
  let cooling = false // vừa gửi lệnh, chưa đủ SNAPSHOT_MIN_GAP_MS
  let misses = 0
  let timeout: NodeJS.Timeout | null = null
  let cool: NodeJS.Timeout | null = null
  let refresh: NodeJS.Timeout | null = null
  let settle: NodeJS.Timeout | null = null // lần chụp hẹn sau khi đổi slide

  function startCooling(): void {
    if (cool) clearTimeout(cool)
    cooling = true
    cool = setTimeout(() => {
      cooling = false
      cool = null
      pump()
    }, SNAPSHOT_MIN_GAP_MS)
  }

  function pump(): void {
    if (!on || !wanted || inFlight || cooling) return
    wanted = false
    inFlight = true
    startCooling()
    timeout = setTimeout(missed, SNAPSHOT_TIMEOUT_MS)
    request()
  }

  function missed(): void {
    timeout = null
    inFlight = false
    misses++
    if (misses >= SNAPSHOT_MAX_MISSES) {
      stop()
      onUnsupported()
      return
    }
    wanted = true
    pump()
  }

  function want(): void {
    wanted = true
    pump()
  }

  function stop(): void {
    on = false
    wanted = false
    inFlight = false
    cooling = false
    for (const t of [timeout, cool, settle]) if (t) clearTimeout(t)
    if (refresh) clearInterval(refresh)
    timeout = cool = settle = refresh = null
  }

  return {
    /** Bật: chụp ngay 1 tấm, rồi chụp lại định kỳ. */
    start(): void {
      if (on) return
      on = true
      misses = 0
      refresh = setInterval(want, SNAPSHOT_REFRESH_MS)
      want()
    },
    stop,
    /** Slide mới: chụp khi hiệu ứng chuyển xong (bấm slide liên tục thì chỉ chụp slide cuối). */
    slideChanged(): void {
      if (!on) return
      if (settle) clearTimeout(settle)
      settle = setTimeout(() => {
        settle = null
        want()
      }, SNAPSHOT_SETTLE_MS)
    },
    /** Đã nhận 1 ảnh OUTPUT_FRAME. */
    received(): void {
      misses = 0
      if (!inFlight) {
        // Ảnh do máy khác xin (FreeShow gửi ảnh cho mọi máy nối vào, giới hạn 0,7 giây tính chung): xin ngay thì
        // FreeShow bỏ qua không trả lời và mình chờ tới SNAPSHOT_TIMEOUT_MS (gặp 20/12 khi 2 máy cùng nối).
        if (on) startCooling()
        return
      }
      inFlight = false
      if (timeout) clearTimeout(timeout)
      timeout = null
      pump()
    },
    /** Đang chờ ảnh (ảnh lớn đang tải qua wifi): hỏi thăm chưa có trả lời thì đừng vội nối lại. */
    busy: (): boolean => inFlight,
  }
}
