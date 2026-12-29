// Mock bàn âm thanh (nút loa), điện thoại làm camera (cùng chữ ký với realControlService); mức tiếng
// giả lên xuống như người đang nói (hàm sin, không random). Bàn âm thanh ban đầu: mocks/studioMock.ts.
import { CAMERA_QUALITIES, cameraSourceName, MAX_CAMERAS, type AudioLevel, type CameraView, type StudioState } from '@shared/protocol'
import { addMockSource, removeMockSource } from './mockObsSources'
import { delay, getDashboard, scenario, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

/** ID tĩnh của nguồn điện thoại N trong mock (mock-strategy: không random). */
const CAMERA_SOURCE_ID_BASE = 30

const LEVELS_MS = 125
const MOCK_4K = { width: 3840, height: 2160, rate: 30 }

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

/** ?audio=lost: sau 8 giây nguồn đầu tiên (Bàn mixer) ngưng báo mức tiếng, như rút dây/soundcard tuột. */
function visibleLevels(t: number): AudioLevel[] {
  return mockLevels(t).filter((_, i) => !(scenario.audioLost && i === 0 && t > 8000))
}

/** Điện thoại giả: thêm xong 3 giây thì "đang gửi hình"; nguồn của nó (đang ẩn) nằm trong "Nguồn trong cảnh". */
function patchCamera(id: string, patch: Partial<CameraView>) {
  setStudio((s) => ({ ...s, cameras: s.cameras.map((c) => (c.id === id ? { ...c, ...patch } : c)) }))
}

type StudioFeatures = Pick<ControlService, 'setAudio' | 'watchStudio' | 'addCamera' | 'removeCamera' | 'limitCamera'>

export const mockStudio: StudioFeatures = {
  async setAudio(name, patch) {
    await delay(150)
    if (!getDashboard().studio.audio.some((a) => a.name === name)) throw new ServiceError('Không có nguồn tiếng này trong OBS')
    return setStudio((s) => ({ ...s, audio: s.audio.map((a) => (a.name === name ? { ...a, ...patch } : a)) }))
  },

  async addCamera() {
    await delay()
    const used = new Set(getDashboard().studio.cameras.map((c) => c.id))
    const n = Array.from({ length: MAX_CAMERAS }, (_, i) => i + 1).find((i) => !used.has(`dt${i}`))
    if (!n) throw new ServiceError(`Đã đủ ${MAX_CAMERAS} điện thoại. Xoá bớt rồi thêm lại.`)
    const camera: CameraView = {
      id: `dt${n}`,
      name: `Điện thoại ${n}`,
      link: `https://192.168.1.10:8443/camera/mock-dt${n}`,
      publishing: false,
      onAir: false,
      signal: 'idle',
      mode: null,
      qualities: [],
      maxQuality: null,
      rotation: 0,
    }
    setStudio((s) => ({ ...s, cameras: [...s.cameras, camera] }))
    if (getDashboard().sources.scene) {
      const sound = { name: cameraSourceName(camera.name), volumeDb: 0, muted: true }
      setStudio((s) => ({ ...s, audio: [...s.audio, sound] }))
      addMockSource({ id: CAMERA_SOURCE_ID_BASE + n, name: cameraSourceName(camera.name), kind: 'browser', visible: false, rotation: 0, zoom: 100 })
    }
    setTimeout(() => patchCamera(camera.id, { publishing: true, signal: 'ok', mode: MOCK_4K, qualities: CAMERA_QUALITIES }), 3000)
    return camera
  },

  async removeCamera(id) {
    await delay()
    const camera = getDashboard().studio.cameras.find((c) => c.id === id)
    if (!camera) return
    const shown = getDashboard().sources.items.some((item) => item.name === cameraSourceName(camera.name) && item.visible)
    if (shown) throw new ServiceError('Điện thoại này đang lên sóng. Bấm nguồn hoặc cảnh khác để chiếu rồi mới xoá.')
    setStudio((s) => ({ audio: s.audio.filter((a) => a.name !== cameraSourceName(camera.name)), cameras: s.cameras.filter((c) => c.id !== id) }))
    removeMockSource(cameraSourceName(camera.name))
  },

  /** Giảm xong 1 giây thì điện thoại gửi mức mới, lời hết chậm. */
  async limitCamera(id, max) {
    await delay()
    patchCamera(id, { maxQuality: max })
    const height = Number(max ?? '2160')
    setTimeout(() => {
      patchCamera(id, { mode: { width: (height * 16) / 9, height, rate: 30 } })
      if (max) update((d) => ({ ...d, lyricsDelay: null }))
    }, 1000)
  },

  watchStudio(onMessage) {
    const started = Date.now()
    const timer = setInterval(() => {
      if (getDashboard().obs.status === 'ready') onMessage({ type: 'studio:levels', levels: visibleLevels(Date.now() - started) })
    }, LEVELS_MS)
    return () => clearInterval(timer)
  },
}
