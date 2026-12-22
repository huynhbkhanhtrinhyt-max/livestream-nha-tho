// "Tắt hệ thống live" (chỉ máy chính): dừng Facebook/YouTube → xoá điện thoại làm camera + gỡ nguồn điện thoại / Chrome cho
// live trong OBS (Daniel chốt 22/12) → tắt MediaMTX → tắt server.
import type { RevokeReason } from '../../../shared/protocol'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'

export interface SystemServiceOptions {
  isStreaming: () => boolean
  stopRestreams: () => Promise<void>
  /** sessionCleanup.endSession: không ném lỗi, OBS treo thì tự thôi chờ. */
  endSession: () => Promise<void>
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
      await options.stopRestreams()
      await options.endSession()
      await options.killMediamtx()
      options.revokeControl('shutdown')
      setTimeout(options.exit, options.exitDelayMs ?? 500)
    },
  }
}

export type SystemService = ReturnType<typeof createSystemService>
