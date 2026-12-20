// "Tắt hệ thống live" (chỉ máy chính): dừng ghi hình → dừng Facebook/YouTube → tắt MediaMTX → tắt server.
import type { RevokeReason } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

export interface SystemServiceOptions {
  isStreaming: () => boolean
  /** Đang ghi hình (vd bấm ghi trong OBS) thì dừng cho xong file trước khi tắt. */
  stopRecording: () => Promise<void>
  stopRestreams: () => Promise<void>
  killMediamtx: () => Promise<void>
  revokeControl: (reason: RevokeReason) => void
  exit: () => void
  exitDelayMs?: number
}

export function createSystemService(options: SystemServiceOptions) {
  return {
    /** Trả về trước khi server tắt (controller kịp trả 202); server thoát sau `exitDelayMs`. */
    async shutdown(): Promise<void> {
      if (options.isStreaming()) throw new ServiceError('conflict', 'Hãy bấm DỪNG PHÁT trước khi tắt hệ thống')
      log.info('Đang tắt hệ thống live…')
      await options.stopRecording().catch(() => undefined)
      await options.stopRestreams()
      await options.killMediamtx()
      options.revokeControl('shutdown')
      setTimeout(options.exit, options.exitDelayMs ?? 500)
    },
  }
}

export type SystemService = ReturnType<typeof createSystemService>
