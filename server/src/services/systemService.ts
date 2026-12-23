// "Tắt hệ thống live" (chỉ máy chính): đang phát thì tự dừng phát trước (Daniel chốt 24/12) → dừng Facebook/YouTube → xoá điện thoại làm camera + gỡ nguồn điện thoại / Chrome cho
// live trong OBS (Daniel chốt 22/12) → tắt MediaMTX → tắt server.
import type { RevokeReason } from '../../../shared/protocol'
import { log } from '../lib/log'

/** OBS treo thì lệnh dừng phát không bao giờ trả lời: quá chừng này thì vẫn tắt tiếp (máy chủ hình tắt thì TV cũng dừng). */
export const STOP_STREAM_MAX_MS = 12_000

export interface SystemServiceOptions {
  isStreaming: () => boolean
  /** obsService.stopStream. */
  stopStream: () => Promise<unknown>
  stopRestreams: () => Promise<void>
  /** sessionCleanup.endSession: không ném lỗi, OBS treo thì tự thôi chờ. */
  endSession: () => Promise<void>
  killMediamtx: () => Promise<void>
  revokeControl: (reason: RevokeReason) => void
  exit: () => void
  exitDelayMs?: number
}

export function createSystemService(options: SystemServiceOptions) {
  let stopping = false

  async function stopStream(): Promise<void> {
    if (!options.isStreaming()) return
    let timer: NodeJS.Timeout | undefined
    const tooLong = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('OBS không trả lời')), STOP_STREAM_MAX_MS)
    })
    try {
      await Promise.race([options.stopStream(), tooLong])
    } catch (error) {
      log.warn(`OBS chưa dừng phát được: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    /** Đang tắt dở (bấm biểu tượng lúc này phải khởi động lại từ đầu). */
    isStopping: (): boolean => stopping,
    /** Trả về trước khi server tắt (controller kịp trả 202); server thoát sau `exitDelayMs`. */
    async shutdown(): Promise<void> {
      if (stopping) return
      stopping = true
      log.info('Đang tắt hệ thống live…')
      try {
        await stopStream()
        await options.stopRestreams()
        await options.endSession()
        await options.killMediamtx()
      } catch (error) {
        stopping = false
        throw error
      }
      options.revokeControl('shutdown')
      setTimeout(options.exit, options.exitDelayMs ?? 500)
    },
  }
}

export type SystemService = ReturnType<typeof createSystemService>
