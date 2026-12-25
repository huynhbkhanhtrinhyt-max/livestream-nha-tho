// FreeShow chỉ chiếu hình / video nền, không có chữ (25/12: máy chiếu có hình mà live không hiện vì ta chỉ hỏi "có slide không").
// FreeShow tự gửi tin BACKGROUND khi bật nền, nhưng KHÔNG báo khi tắt nền: máy chính thì hỏi OUT nhịp BACKGROUND_OUT_MS để ẩn kịp.
import { z } from 'zod'
import { isShowingOut, type FreeshowOutEntry } from './freeshowMessages'

/** Mỗi lần hỏi OUT, FreeShow gửi kèm ảnh nền ~0,8 MB: chỉ hỏi nhanh khi FreeShow nằm ngay trên máy chính, không qua wifi. */
export const BACKGROUND_OUT_MS = 2_000
const messageSchema = z.object({ filePath: z.string().optional() })

const pathOf = ({ out }: FreeshowOutEntry): string => {
  const path = (out?.background as { path?: unknown } | null | undefined)?.path
  return typeof path === 'string' ? path : ''
}

export function createBackgroundWatch({ isLocal, askOut, now }: { isLocal: boolean; askOut: () => void; now: () => number }) {
  let known = ''
  let askedAt = 0
  return {
    /** Vừa có tin OUT. Trả nhịp hỏi OUT tiếp theo; undefined = như bình thường. */
    seen(entry: FreeshowOutEntry): number | undefined {
      known = pathOf(entry)
      return isLocal && !entry.out?.slide && isShowingOut(entry) ? BACKGROUND_OUT_MS : undefined
    },
    /** Tin BACKGROUND: nền khác cái đã biết thì hỏi lại đang chiếu gì (giãn cách để không hỏi vòng). */
    changed(data: unknown): void {
      const path = messageSchema.safeParse(data).data?.filePath ?? ''
      if (path === known || now() - askedAt < BACKGROUND_OUT_MS) return
      askedAt = now()
      askOut()
    },
  }
}
