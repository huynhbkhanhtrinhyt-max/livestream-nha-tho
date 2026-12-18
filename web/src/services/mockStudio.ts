// Phần mock của Phòng phát (cùng chữ ký với realControlService): bàn âm thanh, kiểu chuyển cảnh, mức tiếng giả
// (lên xuống như người đang nói, hàm sin, không random). Ảnh nhỏ các cảnh để trống: ô cảnh vẽ khung mẫu.
// Bàn âm thanh ban đầu: mocks/studioMock.ts.
import type { AudioLevel, StudioState } from '@shared/protocol'
import { delay, getDashboard, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

const LEVELS_MS = 125

function setStudio(change: (studio: StudioState) => StudioState): StudioState {
  update((d) => ({ ...d, studio: change(d.studio) }))
  return getDashboard().studio
}

/** Mức tiếng giả: bàn mixer như người đang nói (có lúc gần chạm đỏ), nguồn đang tắt tiếng thì im. */
function mockLevels(t: number): AudioLevel[] {
  return getDashboard().studio.audio.map((a, i) => {
    if (a.muted) return { name: a.name, levelDb: -100, peakDb: -100 }
    const wave = Math.sin(t / 400 + i) * 0.5 + Math.sin(t / 130 + i * 2) * 0.5
    const levelDb = -24 + wave * 10 + a.volumeDb
    return { name: a.name, levelDb, peakDb: Math.min(0, levelDb + 8) }
  })
}

type StudioFeatures = Pick<ControlService, 'setAudio' | 'setTransition' | 'watchStudio'>

export const mockStudio: StudioFeatures = {
  async setAudio(name, patch) {
    await delay(150)
    if (!getDashboard().studio.audio.some((a) => a.name === name)) throw new ServiceError('Không có nguồn tiếng này trong OBS')
    return setStudio((s) => ({ ...s, audio: s.audio.map((a) => (a.name === name ? { ...a, ...patch } : a)) }))
  },

  async setTransition(kind) {
    await delay(150)
    if (getDashboard().obs.status !== 'ready') throw new ServiceError('OBS chưa sẵn sàng. Bấm "Mở OBS" rồi thử lại.')
    return setStudio((s) => ({ ...s, transition: kind }))
  },

  watchStudio(onMessage) {
    const started = Date.now()
    const timer = setInterval(() => {
      if (getDashboard().obs.status === 'ready') onMessage({ type: 'studio:levels', levels: mockLevels(Date.now() - started) })
    }, LEVELS_MS)
    return () => clearInterval(timer)
  },
}
