// Bàn âm thanh mẫu cho Phòng phát khi chạy mock: bàn mixer (đang có tiếng), nhạc nền (đang tắt).
import { CAMERA_QUALITIES, cameraSourceName, type CameraView, type LyricsDelay, type StudioState } from '@shared/protocol'

/** Tình huống điện thoại làm camera: ?camera=lost (ngừng kết nối) | weak (mạng yếu) | 4k (đang gửi 4K, chiếm nhiều wifi). */
export type MockCameraScenario = 'lost' | 'weak' | '4k'

export const MOCK_CAMERA_NAME = 'Điện thoại 1'

/** Điện thoại mẫu của tình huống ?camera=…: nguồn "Điện thoại 1 (camera)" (đang ẩn) trong cảnh đang phát (sourcesMock). */
function scenarioCamera(scenario: MockCameraScenario): CameraView {
  const heavy = scenario === '4k'
  return {
    id: 'dt1',
    name: MOCK_CAMERA_NAME,
    link: 'https://192.168.1.10:8443/camera/mock-dt1',
    publishing: scenario !== 'lost',
    onAir: false,
    signal: heavy ? 'ok' : scenario,
    mode: scenario === 'lost' ? null : { width: heavy ? 3840 : 1280, height: heavy ? 2160 : 720, rate: 30 },
    qualities: CAMERA_QUALITIES,
    maxQuality: null,
    rotation: 0,
  }
}

/** OBS chưa sẵn sàng thì bàn âm thanh trống. */
export function initialMockStudio(obsReady: boolean, camera: MockCameraScenario | null = null): StudioState {
  if (!obsReady) return { audio: [], cameras: [] }
  return {
    audio: [
      { name: 'Bàn mixer', volumeDb: -3, muted: false },
      { name: 'Nhạc nền', volumeDb: -12, muted: true },
      ...(camera ? [{ name: cameraSourceName(MOCK_CAMERA_NAME), volumeDb: 0, muted: true }] : []),
    ],
    cameras: camera ? [scenarioCamera(camera)] : [],
  }
}

/** ?lyrics=slow: lời từ FreeShow về chậm. Kèm ?camera=4k thì lý do là điện thoại gửi 4K, không thì wifi của máy FreeShow. */
export function mockLyricsDelay(camera: MockCameraScenario | null): LyricsDelay {
  const base = { state: 'slow', machine: 'LAPTOP-LOI' } as const
  if (camera !== '4k') return { ...base, cause: 'wifi', camera: null }
  return { ...base, cause: 'camera', camera: { id: 'dt1', name: MOCK_CAMERA_NAME, quality: '2160', reduceTo: '1080' } }
}
