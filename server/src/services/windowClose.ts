// Đang phát mà đóng cửa sổ điều khiển trên máy chính (bấm X) = tắt phần mềm: sau 10 giây tự dừng phát rồi tắt hệ thống live
// (Daniel chốt 24/12). Việc này ngắt cả buổi live nên chỉ làm khi trang báo rõ là đang đóng (sự kiện `pagehide` của trình
// duyệt): Edge bị lỗi, máy ngủ, mất kết nối thì KHÔNG tắt. F5 hoặc mở lại cửa sổ trong 10 giây thì huỷ. Còn cửa sổ điều khiển
// khác đang mở trên máy chính thì thôi. Chưa phát thì đóng cửa sổ không tắt gì, bấm biểu tượng là mở lại (Daniel chốt 24/12).
import { log } from '../lib/log'

export const CLOSE_GRACE_MS = 10_000

export interface WindowCloseDeps {
  isStreaming: () => boolean
  /** Trên máy chính còn trang điều khiển nào đang nối không. */
  mainPcOpen: () => boolean
  /** systemService.shutdown: tự dừng phát trước. */
  shutdown: () => Promise<void>
}

export function createWindowClose({ isStreaming, mainPcOpen, shutdown }: WindowCloseDeps) {
  let timer: NodeJS.Timeout | null = null

  function cancel(): boolean {
    if (!timer) return false
    clearTimeout(timer)
    timer = null
    return true
  }

  async function finish(): Promise<void> {
    timer = null
    if (mainPcOpen() || !isStreaming()) return
    log.warn('Đã đóng cửa sổ điều khiển trên máy chính lúc đang phát: dừng phát và tắt hệ thống live')
    try {
      await shutdown()
    } catch (error) {
      log.error('Chưa tắt được hệ thống live', error)
    }
  }

  return {
    /** Trang điều khiển trên máy chính báo đang đóng (cả khi F5). */
    closed(): void {
      cancel()
      // Chưa phát thì thôi: nếu không, ai đó bấm phát từ điện thoại trong 10 giây này sẽ bị tắt oan.
      if (!isStreaming()) return
      timer = setTimeout(() => void finish(), CLOSE_GRACE_MS)
    },
    /** Máy chính vừa mở (lại) trang điều khiển. */
    opened(): void {
      if (cancel()) log.info('Cửa sổ điều khiển mở lại: không tắt gì')
    },
    stop: (): void => void cancel(),
  }
}

export type WindowClose = ReturnType<typeof createWindowClose>
