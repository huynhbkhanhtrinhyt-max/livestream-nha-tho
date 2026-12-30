// Phần mock của danh sách nguồn trong thẻ Xem live (bấm 1 nguồn = chỉ chiếu nguồn đó) và nút "Mở Chrome cho live"
// (cùng chữ ký với realControlService). Nút Chrome tự thêm nguồn "Chrome cho live" (đang ẩn) vào cảnh đang phát.
import { cameraSourceName, LIVE_CHROME_SOURCE, type ObsSource } from '@shared/protocol'
import { playMockMedia } from './mockMedia'
import { drawMockPreview } from './mockPreview'
import { delay, getDashboard, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

/** ID tĩnh (mock-strategy): nguồn Chrome cho live. */
const CHROME_SOURCE_ID = 20
/** ~30 hình/giây như máy chính thật. */
const MOCK_FRAME_MS = 33

/** Thêm 1 nguồn (đang ẩn) lên đầu danh sách nguồn của cảnh đang phát, như OBS thêm nguồn mới ở trên cùng. */
export function addMockSource(source: ObsSource): 'added' | 'existing' {
  const { sources } = getDashboard()
  if (sources.items.some((item) => item.name === source.name)) return 'existing'
  update((d) => ({ ...d, sources: { ...d.sources, items: [source, ...d.sources.items] } }))
  return 'added'
}

export function removeMockSource(name: string): void {
  update((d) => ({ ...d, sources: { ...d.sources, items: d.sources.items.filter((item) => item.name !== name) } }))
}

/** Chỉ chiếu nguồn này, ẩn các nguồn khác. */
export function showMockSource(name: string): void {
  update((d) => ({ ...d, sources: { ...d.sources, items: d.sources.items.map((item) => ({ ...item, visible: item.name === name })) } }))
  playMockMedia(name)
}

export const mockObsSources: Pick<ControlService, 'showSource' | 'rotateSource' | 'zoomSource' | 'openLiveChrome' | 'watchObsPreview' | 'lightenCameras'> = {
  watchObsPreview(onFrame) {
    const canvas = document.createElement('canvas')
    const timer = setInterval(() => {
      const { obs, cameraWindow } = getDashboard()
      if (obs.status === 'ready' && obs.currentScene) drawMockPreview(canvas, obs.currentScene, cameraWindow, onFrame)
    }, MOCK_FRAME_MS)
    return () => clearInterval(timer)
  },

  async showSource(id) {
    await delay(150)
    const { sources, obs } = getDashboard()
    if (obs.status !== 'ready' || !sources.scene) throw new ServiceError('OBS chưa sẵn sàng. Chờ vài giây rồi bấm lại.')
    const target = sources.items.find((item) => item.id === id)
    if (!target) throw new ServiceError('Không thấy nguồn này trong cảnh đang phát.')
    showMockSource(target.name)
  },

  async zoomSource(id, body) {
    await delay(150)
    if (!('zoom' in body)) return
    update((d) => ({ ...d, sources: { ...d.sources, items: d.sources.items.map((source) => (source.id === id ? { ...source, zoom: body.zoom } : source)) } }))
  },

  async rotateSource(id, rotation) {
    await delay(150)
    const item = getDashboard().sources.items.find((source) => source.id === id)
    if (!item) throw new ServiceError('Không thấy nguồn này trong cảnh đang phát.')
    update((d) => ({
      ...d,
      sources: { ...d.sources, items: d.sources.items.map((source) => (source.id === id ? { ...source, rotation } : source)) },
      studio: { ...d.studio, cameras: d.studio.cameras.map((c) => (cameraSourceName(c.name) === item.name ? { ...c, rotation } : c)) },
    }))
  },

  /** ?stream=lag: giảm camera xong thì hết giật. */
  async lightenCameras() {
    await delay(1500)
    const cameras = getDashboard().stream.lag?.heavyCameras.map((camera) => camera.name) ?? []
    if (cameras.length === 0) throw new ServiceError('Camera đã ở mức nhẹ rồi.')
    update((d) => ({ ...d, stream: { ...d.stream, lag: null } }))
    return cameras
  },

  async openLiveChrome() {
    await delay()
    const { sources, obs } = getDashboard()
    if (obs.status !== 'ready' || !sources.scene) return { source: 'no-obs', scene: null }
    const source = addMockSource({ id: CHROME_SOURCE_ID, name: LIVE_CHROME_SOURCE, kind: 'window', visible: false, rotation: 0, zoom: 100 })
    return { source, scene: sources.scene }
  },
}
