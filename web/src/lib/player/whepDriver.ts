// Cách phát chính: WebRTC (WHEP) từ MediaMTX, trễ < 1 giây.
import { whepUrl } from '@/config'
import { createAudioMeter } from './audioMeter'
import { playVideo, watchPlayback } from './playback'
import type { PlayerDriver } from './types'
import { startWhep, WhepError } from './whepClient'
import { watchWhepStats } from './whepStats'

export const whepDriver: PlayerDriver = {
  async start(video, callbacks) {
    let failed = false
    const fail = (reason: 'offline' | 'error') => {
      if (failed) return
      failed = true
      callbacks.onFail(reason)
    }

    let session
    try {
      session = await startWhep(whepUrl(), () => fail('error'))
    } catch (error) {
      fail(error instanceof WhepError && error.status === 404 ? 'offline' : 'error')
      return () => {}
    }

    video.srcObject = session.stream
    const stopWatch = watchPlayback(video, { onPlaying: callbacks.onPlaying, onStall: () => fail('error') })
    // Chỉ điện thoại ("Kiểm tra nhanh") cần số đo; TV không tốn công đo.
    const meter = callbacks.onStats ? createAudioMeter(session.stream) : null
    const stopStats = callbacks.onStats ? watchWhepStats(session.pc, callbacks.onStats, meter?.level) : () => {}
    void playVideo(video, callbacks.onBlocked)

    return () => {
      failed = true
      stopWatch()
      stopStats()
      meter?.close()
      session.stop()
      video.srcObject = null
    }
  },
}
