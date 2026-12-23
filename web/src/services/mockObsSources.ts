// Phần mock của danh sách nguồn trong thẻ Xem live (bấm 1 nguồn = chỉ chiếu nguồn đó) và nút "Mở Chrome cho live"
// (cùng chữ ký với realControlService). Nút Chrome tự thêm nguồn "Chrome cho live" (đang ẩn) vào cảnh đang phát.
import { LIVE_CHROME_SOURCE, type ObsSource } from '@shared/protocol'
import { delay, getDashboard, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

/** ID tĩnh (mock-strategy): nguồn Chrome cho live. */
const CHROME_SOURCE_ID = 20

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

const escapeXml = (text: string) => text.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** Ảnh giả của cảnh đang chọn (SVG): tên cảnh + giờ, đổi mỗi giây như ảnh OBS thật. */
function mockPreviewImage(scene: string): string {
  const time = new Date().toLocaleTimeString('vi-VN')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e3a5f"/><stop offset="1" stop-color="#0b0f14"/></linearGradient></defs>' +
    '<rect width="960" height="540" fill="url(#g)"/>' +
    `<text x="480" y="250" fill="#fff" font-family="sans-serif" font-size="56" text-anchor="middle">${escapeXml(scene)}</text>` +
    `<text x="480" y="330" fill="#cbd5e1" font-family="sans-serif" font-size="36" text-anchor="middle">${time}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export const mockObsSources: Pick<ControlService, 'showSource' | 'openLiveChrome' | 'getObsPreview' | 'lightenCameras'> = {
  async getObsPreview() {
    await delay(100)
    const { obs } = getDashboard()
    if (obs.status !== 'ready' || !obs.currentScene) throw new ServiceError('OBS chưa sẵn sàng nên chưa xem trước được. Chờ vài giây.')
    return { scene: obs.currentScene, image: mockPreviewImage(obs.currentScene) }
  },

  async showSource(id) {
    await delay(150)
    const { sources, obs } = getDashboard()
    if (obs.status !== 'ready' || !sources.scene) throw new ServiceError('OBS chưa sẵn sàng. Chờ vài giây rồi bấm lại.')
    if (!sources.items.some((item) => item.id === id)) throw new ServiceError('Không thấy nguồn này trong cảnh đang phát.')
    update((d) => ({ ...d, sources: { ...d.sources, items: d.sources.items.map((item) => ({ ...item, visible: item.id === id })) } }))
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
    const source = addMockSource({ id: CHROME_SOURCE_ID, name: LIVE_CHROME_SOURCE, kind: 'window', visible: false })
    return { source, scene: sources.scene }
  },
}
