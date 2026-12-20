// Cách phát chính: WebRTC (WHEP) từ MediaMTX, trễ < 1 giây.
import { whepUrl } from '@/config'
import { createAudioMeter, createLazyAudioMeter } from './audioMeter'
import { playVideo, watchPlayback } from './playback'
import type { FailReason, PlayerDriver } from './types'
import { startWhep, whepFailReason, type WhepSession } from './whepClient'
import { watchWhepStats } from './whepStats'

export const whepDriver: PlayerDriver = {
  async start(video, callbacks) {
    let failed = false
    const fail = (reason: FailReason) => {
      if (failed) return
      failed = true
      callbacks.onFail(reason)
    }

    let session: WhepSession
    try {
      session = await startWhep(whepUrl(), () => fail('error'))
    } catch (error) {
      fail(whepFailReason(error))
      return () => {}
    }
    const opened = session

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
      stopWatch = watchPlayback(video, { onPlaying: callbacks.onPlaying, onStall: () => fail('error') })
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
