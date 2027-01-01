// Hỏi – trả lời với scripts/doc-powerpoint.ps1 (bảng slide, 26/12): mỗi câu hỏi 1 dòng JSON có số `ask`, câu trả lời mang lại đúng số đó.
import { z } from 'zod'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

export interface PowerpointAsk {
  /** `warm`: mở sẵn PowerPoint ngầm · `page`: ảnh Full HD + chữ của 1 slide (lightDeck.ts) · `ready`: mở sẵn 1 bài rồi ẩn (`index` 1 = máy chiếu đang được cửa sổ của phần mềm che; trả `done`: false = để lần sau) · `quit`: đóng mọi bài phần mềm đã mở · `aside`: dời cửa sổ FreeShow khỏi máy chiếu (`id` = mã màn hình đó). */
  do: 'warm' | 'deck' | 'picture' | 'page' | 'ready' | 'show' | 'stop' | 'quit' | 'aside' | 'cover' | 'raise' | 'uncover'
  /** Đường dẫn file PowerPoint. */
  id: string
  /** File đang ở bản nào: đổi là vừa được sửa, phải mở lại. */
  stamp: string
  index: number
  /** `show`: bài FreeShow tự chiếu đang nằm trên máy chiếu, phải che cả nó. */
  over?: boolean
}
export type AskPowerpoint = (request: PowerpointAsk) => Promise<unknown>

/** Slide có hiệu ứng lặp mãi làm mỗi lệnh mất tới 5 giây, lấy ảnh nhiều slide thì phải xếp hàng. */
export const ASK_TIMEOUT_MS = 30_000
const FAILED = 'PowerPoint chưa làm được. Đóng hộp thoại đang mở trong PowerPoint (nếu có) rồi bấm lại.'
const CLOSED = 'Chưa đọc được PowerPoint trên máy này. Chờ vài giây rồi bấm lại.'

const replySchema = z.looseObject({ ask: z.number().int(), ok: z.boolean(), why: z.string().optional() })
/** Câu báo theo lỗi của PowerPoint / script. */
const REASONS: Array<[RegExp, string]> = [
  [/Không thấy file/, 'Không thấy file này nữa. Xem lại thư mục PowerPoint (nút thư mục cạnh nút tải lại).'],
  [/chưa có slide/, 'File này chưa có slide nào.'],
  [/80040154|class not registered|Retrieving the COM class/i, 'Máy chính chưa cài PowerPoint.'],
]
/** Lỗi lạ thì ghi nguyên văn vào nhật ký, người vận hành chỉ thấy câu chung. */
function explain(why = ''): string {
  const known = REASONS.find(([pattern]) => pattern.test(why))?.[1]
  if (!known) log.warn(`PowerPoint báo lỗi: ${why}`)
  return known ?? FAILED
}

export function createReaderAsks(write: (line: string) => boolean) {
  const waiting = new Map<number, { done: (reply: unknown) => void; fail: (error: Error) => void }>()
  let count = 0

  return {
    ask: (request: PowerpointAsk): Promise<unknown> =>
      new Promise((resolve, reject) => {
        const id = ++count
        const timer = setTimeout(() => waiting.get(id)?.fail(new ServiceError('not-ready', FAILED)), ASK_TIMEOUT_MS)
        const settle = () => {
          clearTimeout(timer)
          waiting.delete(id)
        }
        waiting.set(id, { done: (reply) => (settle(), resolve(reply)), fail: (error) => (settle(), reject(error)) })
        if (!write(`${JSON.stringify({ ask: id, ...request })}\n`)) waiting.get(id)?.fail(new ServiceError('not-ready', CLOSED))
      }),
    /** Dòng này có phải câu trả lời không. */
    take(line: unknown): boolean {
      const reply = replySchema.safeParse(line)
      if (!reply.success) return false
      const asker = waiting.get(reply.data.ask)
      if (reply.data.ok) asker?.done(reply.data)
      else asker?.fail(new ServiceError('not-ready', explain(reply.data.why)))
      return true
    },
    /** Script thoát: không ai trả lời nữa. */
    closeAll(): void {
      for (const asker of [...waiting.values()]) asker.fail(new ServiceError('not-ready', CLOSED))
    },
  }
}
