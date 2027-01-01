// Nhận ra OBS bị treo (Daniel gặp 31/12: phần mềm báo "OBS đã sẵn sàng" mà OBS không làm gì, nút trên màn hình khoá mãi). Nối được không có nghĩa là OBS còn làm việc:
// lệnh nào quá `waitMs` không có trả lời thì coi là treo, tới khi chính lệnh đó trả lời (OBS chạy lại được) hoặc kết nối đóng (OBS đã tắt).
import { ServiceError } from '../lib/serviceError'
import { OBS_PROBLEMS } from './obsStatus'

/** Dài hơn mọi lệnh bình thường, kể cả thêm camera trên máy yếu. */
export const STUCK_MS = 15_000

export function createObsGuard(onChange: () => void, waitMs = STUCK_MS) {
  let stuck = new Set<Promise<unknown>>()

  return {
    isStuck: (): boolean => stuck.size > 0,
    /** Chờ trả lời có giới hạn; lỗi của OBS thì giữ nguyên. */
    async run<T>(reply: Promise<T>): Promise<T> {
      const group = stuck
      let timer: NodeJS.Timeout | undefined
      const tooLong = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new ServiceError('not-ready', OBS_PROBLEMS.hung))
          group.add(reply)
          void release(reply, group)
          if (group === stuck) onChange()
        }, waitMs)
      })
      try {
        return await Promise.race([reply, tooLong])
      } finally {
        clearTimeout(timer)
      }
    },
    /** Kết nối mới: lệnh của kết nối cũ không còn tính. */
    reset(): void {
      stuck = new Set()
    },
  }

  async function release(reply: Promise<unknown>, group: Set<Promise<unknown>>): Promise<void> {
    await reply.catch(() => {})
    group.delete(reply)
    if (group === stuck && group.size === 0) onChange()
  }
}

export type ObsGuard = ReturnType<typeof createObsGuard>
