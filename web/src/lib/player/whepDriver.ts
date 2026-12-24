// Cách phát chính: WebRTC (WHEP) từ MediaMTX, trễ < 1 giây.
import type { StreamVariant } from '@shared/protocol'
import { whepUrl } from '@/config'
import { createAudioMeter, createLazyAudioMeter } from './audioMeter'
import { playVideo, watchPlayback } from './playback'
import type { FailReason, PlayerDriver } from './types'
import { startWhep, whepFailReason, type WhepOptions, type WhepSession } from './whepClient'
import { watchWhepStats } from './whepStats'

/** Cùng máy chủ với mediamtx/xem-xa.yml: chỉ trả lời "địa chỉ của bạn trên internet là gì", không thấy hình. */
const REMOTE_STUN = 'stun:stun.cloudflare.com:3478'
const REMOTE_BUFFER_MS = 300

/** Driver WHEP xem bản `variant` (`high` = luồng chính `live`, `low` = bản nhẹ 480p `live-low`). */
export const createWhepDriver = (variant: StreamVariant): PlayerDriver => whepDriverAt(() => whepUrl(undefined, variant))

function whepDriverAt(address: () => string, options?: WhepOptions): PlayerDriver {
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
        session = await startWhep(address(), () => fail('error'), options)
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

/** Người xem từ xa nối thẳng tới máy chính qua internet (24/12): lời mời đi qua link, hình đi thẳng. */
export const remoteWhepDriver = (token: string): PlayerDriver =>
  whepDriverAt(() => `${window.location.origin}/xem-truc-tiep/${token}`, { iceServers: [{ urls: REMOTE_STUN }], bufferMs: REMOTE_BUFFER_MS })

export const whepDriver = createWhepDriver('high')
/** Bản nhẹ 480p (điện thoại, mạng yếu). */
export const whepLowDriver = createWhepDriver('low')
