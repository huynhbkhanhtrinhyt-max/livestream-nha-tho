// Hỏi FreeShow "đang chiếu slide nào" mà không làm nghẽn wifi (sửa 23/12, đo với laptop trình chiếu thật).
// FreeShow 1.6.8 không tự báo đổi slide. Câu hỏi OUT nặng: mỗi lần hỏi, FreeShow gửi cả bài hát + ảnh nền video (200–860 KB)
// cho MỌI máy đang nối. Bản cũ hỏi OUT mỗi giây nên slide có nền video là trả lời dồn hàng, lời lên live trễ tới vài giây.
// Câu REQUEST_PROGRESS chỉ 0,8 KB, trả lời sau ~6 ms, có số thứ tự slide: hỏi câu này đều đặn, đổi slide trong cùng bài thì
// đổi lời ngay; OUT chỉ để biết đang chiếu bài nào: khi bài đổi, sau khi slide đứng yên, và lâu lâu 1 lần cho chắc.
import { z } from 'zod'

export const PROGRESS_POLL_MS = 400
/** Đổi slide trong cùng bài: đứng yên chừng này mới hỏi OUT xác nhận (bấm slide liên tục thì chỉ hỏi 1 lần). */
export const CONFIRM_MS = 800
/** Không có gì đổi thì chừng này hỏi OUT 1 lần (lời vừa được sửa, đổi sang bài có cùng số slide). */
export const SAFETY_OUT_MS = 10_000
/** OUT chưa trả lời thì không hỏi chồng thêm, tối đa chừng này. */
export const OUT_TIMEOUT_MS = 5_000
/** FreeShow cũ không có REQUEST_PROGRESS: quá chừng này không trả lời thì hỏi OUT mỗi OUT_POLL_MS như trước. */
export const PROGRESS_GIVE_UP_MS = 3_000
export const OUT_POLL_MS = 1_000

const progressSchema = z.object({
  progress: z
    .object({
      currentShowSlide: z.number(),
      slidesLength: z.number(),
      layoutGroups: z.array(z.unknown()).optional(),
      currentProjectIndexes: z.unknown(),
    })
    .passthrough(),
})

export interface SlidePollDeps {
  askProgress: () => void
  askOut: () => void
  /** Cùng bài, sang slide khác (0-based): đổi lời ngay từ dữ liệu bài đã có. */
  onIndex: (index: number) => void
}

export function createSlidePoll({ askProgress, askOut, onIndex }: SlidePollDeps) {
  let timer: NodeJS.Timeout | null = null
  let confirm: NodeJS.Timeout | null = null
  let clock = 0 // số ms từ lúc bắt đầu, tăng theo nhịp hỏi
  let light = true // FreeShow trả lời được REQUEST_PROGRESS
  let safety = SAFETY_OUT_MS
  let loose = false // đang chiếu chữ tạm (Kinh Thánh): chữ chỉ có trong OUT
  let progressAt = 0 // lần trả lời REQUEST_PROGRESS gần nhất
  let outAskedAt: number | null = null // OUT đã hỏi, chưa trả lời
  let outAt = -Infinity // lần có OUT gần nhất
  let again = false
  let index: number | null = null
  let show = '' // dấu hiệu nhận ra bài: số slide, tên các phần, vị trí trong danh sách

  function requestOut(): void {
    if (outAskedAt !== null && clock - outAskedAt < OUT_TIMEOUT_MS) {
      again = true
      return
    }
    again = false
    outAskedAt = clock
    askOut()
  }

  function clearConfirm(): void {
    if (confirm) clearTimeout(confirm)
    confirm = null
  }

  function confirmSoon(): void {
    clearConfirm()
    confirm = setTimeout(requestOut, CONFIRM_MS)
  }

  function tick(): void {
    clock += PROGRESS_POLL_MS
    if (light && clock - progressAt > PROGRESS_GIVE_UP_MS) light = false
    askProgress() // hết "light" vẫn hỏi: câu nhẹ, mạng thông lại là dùng được ngay
    if (clock - outAt >= (light && !loose ? safety : OUT_POLL_MS)) requestOut()
  }

  function stop(): void {
    if (timer) clearInterval(timer)
    timer = null
    clearConfirm()
  }

  return {
    /** Vừa nối + đã chọn layout: hỏi ngay, rồi hỏi đều. */
    start(): void {
      stop()
      clock = progressAt = 0
      light = true
      loose = false
      safety = SAFETY_OUT_MS
      outAskedAt = null
      outAt = -Infinity
      again = false
      index = null
      show = ''
      timer = setInterval(tick, PROGRESS_POLL_MS)
      askProgress()
      requestOut()
    },
    stop,
    /**
     * FreeShow báo có gì đó đổi (OUT_SLIDE_CACHE): hỏi câu nhẹ ngay, rồi OUT khi đã đứng yên (2 bài cùng số slide, cùng tên
     * phần thì câu nhẹ không phân biệt được). FreeShow cũ hoặc đang chiếu chữ tạm thì hỏi OUT luôn.
     */
    nudge(): void {
      if (!timer) return
      askProgress()
      if (!light || loose) requestOut()
      else confirmSoon()
    },
    progress(data: unknown): void {
      const parsed = progressSchema.safeParse(data)
      if (!timer || !parsed.success) return
      light = true
      progressAt = clock
      const { currentShowSlide, slidesLength, layoutGroups, currentProjectIndexes } = parsed.data.progress
      const nextShow = JSON.stringify([slidesLength, layoutGroups, currentProjectIndexes])
      const first = index === null
      const sameShow = nextShow === show
      const moved = currentShowSlide !== index
      show = nextShow
      index = currentShowSlide
      if (first || (sameShow && !moved)) return
      // Bài khác, vừa chiếu hoặc vừa tắt slide: chỉ OUT mới biết bài nào. Cùng bài: đổi lời ngay, xác nhận sau.
      if (!sameShow || currentShowSlide < 0) requestOut()
      else {
        onIndex(currentShowSlide)
        confirmSoon()
      }
    },
    /** Vừa có hình nền khác: chỉ OUT mới biết đang chiếu gì. */
    askNow: (): void => void (timer && requestOut()),
    /**
     * Có tin OUT (mình hỏi, hoặc máy khác hỏi: FreeShow gửi cho mọi máy). `isTemp` = đang chiếu chữ tạm (Kinh Thánh):
     * câu nhẹ không biết chữ đổi nên phải hỏi OUT đều như trước. `safetyMs`: nhịp hỏi OUT khi không có gì đổi.
     */
    out(isTemp: boolean, safetyMs = SAFETY_OUT_MS): void {
      loose = isTemp
      safety = safetyMs
      outAskedAt = null
      outAt = clock
      if (again) requestOut()
    },
  }
}

export type SlidePoll = ReturnType<typeof createSlidePoll>
