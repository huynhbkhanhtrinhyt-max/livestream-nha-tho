// Cách phát chính: WebRTC (WHEP) từ MediaMTX, trễ < 1 giây.
import type { StreamVariant } from '@shared/protocol'
import { whepUrl } from '@/config'
import { createAudioMeter, createLazyAudioMeter } from './audioMeter'
import { playVideo, watchPlayback } from './playback'
import type { FailReason, PlayerDriver } from './types'
import { startWhep, whepFailReason, type WhepSession } from './whepClient'
import { watchWhepStats } from './whepStats'

/** Driver WHEP xem bản `variant` (`high` = luồng chính `live`, `low` = bản nhẹ 480p `live-low`). */
export function createWhepDriver(variant: StreamVariant): PlayerDriver {
  return {
    async start(video, callbacks) {
      let failed = false
      const fail = (reason: FailReason) => {
        if (failed) return
        failed = true
        callbacks.onFail(reason)
      }

      let session: WhepSession
      try {
        session = await startWhep(whepUrl(undefined, variant), () => fail('error'))
      } catch (error) {
        fail(whepFailReason(error))
        return () => {}
      }
      const opened = session
      if (opened.stream.getVideoTracks().length === 0) {
        // Trình duyệt không giải mã được H264 qua WebRTC (TV LG đời cũ): máy chủ chỉ gửi tiếng, chờ thêm cũng đen.
        opened.stop()
        fail('no-picture')
        return () => {}
      }

      let stopWatch = () => {}
      let stopStats = () => {}
      // Mức tiếng chỉ đo khi đang mở "Kiểm tra nhanh" (điện thoại dọc): TV không tạo AudioContext.
      const meter = createLazyAudioMeter(
        () => createAudioMeter(opened.stream),
        () => callbacks.wantsAudioLevel?.() ?? false,
      )
      const stop = () => {
        failed = true
        stopWatch()
        stopStats()
        meter.close()
        opened.stop()
        video.srcObject = null
      }

      try {
        video.srcObject = opened.stream
        stopWatch = watchPlayback(video, {
          onPlaying: callbacks.onPlaying,
          onStall: () => fail('error'),
          onNoPicture: () => fail('late-picture'),
          onFrozen: () => fail('frozen'),
        })
        if (callbacks.onStats) stopStats = watchWhepStats(opened.pc, callbacks.onStats, meter.level)
        void playVideo(video, callbacks.onBlocked)
      } catch (error) {
        // Lỗi giữa chừng: đóng phiên vừa mở để không sót kết nối WebRTC chạy ngầm
        stop()
        throw error
      }
      return stop
    },
  }
}

export const whepDriver = createWhepDriver('high')
/** Bản nhẹ 480p (điện thoại, mạng yếu). */
export const whepLowDriver = createWhepDriver('low')
